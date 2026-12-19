import { BadRequestException, Inject, Injectable } from "@nestjs/common";
import { PRISMA, type PrismaClientLike } from "../../prisma/prisma.module";
import type { RequestUser } from "../../common/decorators/auth.decorators";
import { HealthService } from "../../health/health.service";
import { requirePlatformPermission } from "./permissions";
import { resolveDashboardRange } from "./dashboard-range";
import {
  countBy, latestSubscriptions, summarizeRevenue, summarizeSubscriptions, teamSizes,
  type InvoiceRow, type InvoiceTotal, type SubscriptionRow,
} from "./dashboard-business";

/**
 * Admin dashboard aggregates (deployment-level, for the /admin console).
 * Every number is a real row count or a live health check — nothing is
 * estimated, sampled or invented. Windows are explicit: "current period"
 * is the last 7 days, compared against the 7 days before it (or, when the
 * caller picks `from` and `to`, that span against the same length of time
 * before it: see dashboard-range.ts); a delta is null when the prior
 * window is empty (no baseline, no percentage).
 * Tenant data is aggregated as COUNTS ONLY across organizations — the
 * platform plane never leaks tenant content into the admin console.
 */
@Injectable()
export class AdminDashboardService {
  constructor(
    @Inject(PRISMA) private readonly prisma: PrismaClientLike,
    private readonly health: HealthService,
  ) {}

  async dashboard(user: RequestUser, from?: string, to?: string) {
    requirePlatformPermission(user, "VIEW_PLATFORM_HEALTH");
    const now = new Date();
    let range: ReturnType<typeof resolveDashboardRange>;
    try {
      range = resolveDashboardRange(from, to, now);
    } catch (e) {
      if (e instanceof RangeError) throw new BadRequestException(e.message);
      throw e;
    }

    const db = this.prisma as unknown as Record<string, { count: (args?: object) => Promise<number> }>;
    const count = (model: string, where?: object) =>
      db[model].count(where ? { where } : undefined);
    const window = async (model: string) => {
      const [cur, prev] = await Promise.all([
        count(model, { createdAt: range.current }),
        count(model, { createdAt: range.previous }),
      ]);
      return { cur, prev, deltaPct: prev === 0 ? null : Math.round(((cur - prev) / prev) * 100) };
    };

    const [
      organizations, users, workspaces, targets, scansTotal, findingsTotal,
      usersW, scansW, findingsW, orgsW,
      scanRows, findingRows, userRows, orgRows, workspaceRows, targetRows, severityRows, scanStatusRows, recentUsers, health, svc,
    ] = await Promise.all([
      count("organization"), count("user"), count("workspace"), count("target"),
      count("scan"), count("finding"),
      window("user"), window("scan"), window("finding"), window("organization"),
      this.prisma.scan.findMany({ where: { createdAt: range.series }, select: { createdAt: true } }),
      this.prisma.finding.findMany({ where: { createdAt: range.series }, select: { createdAt: true } }),
      this.prisma.user.findMany({ where: { createdAt: range.series }, select: { createdAt: true } }),
      this.prisma.organization.findMany({ where: { createdAt: range.series }, select: { createdAt: true } }),
      this.prisma.workspace.findMany({ where: { createdAt: range.series }, select: { createdAt: true } }),
      this.prisma.target.findMany({ where: { createdAt: range.series }, select: { createdAt: true } }),
      this.prisma.finding.groupBy({ by: ["severity"], _count: true }),
      this.prisma.scan.groupBy({ by: ["status"], _count: true }),
      this.prisma.user.findMany({
        orderBy: { createdAt: "desc" }, take: 8,
        select: {
          id: true, name: true, email: true, status: true, isPlatformAdmin: true, createdAt: true, lastLoginAt: true,
          memberships: { take: 1, select: { role: true, organization: { select: { name: true } } } },
        },
      }),
      this.health.check(),
      this.health.serviceChecks(),
    ]);

    const days = range.days;
    const bucket = (rows: Array<{ createdAt: Date }>) => {
      const counts = days.map(() => 0);
      for (const r of rows) {
        const i = range.bucketOf(new Date(r.createdAt));
        if (i >= 0) counts[i] += 1;
      }
      return counts;
    };
    const byStatus = (rows: Array<{ status: string; _count: number }>) =>
      Object.fromEntries(rows.map((r) => [r.status, r._count]));

    return {
      generatedAt: now.toISOString(),
      counts: { organizations, users, workspaces, targets, scans: scansTotal, findings: findingsTotal },
      windows: { users: usersW, scans: scansW, findings: findingsW, organizations: orgsW },
      // a failure in the business figures must not take the rest of the overview down with it
      business: await this.business(now).catch(() => null),
      // what the series and the "new in" windows cover (the default is the last 14 days, 7 against 7): `step` is what one point is
      // (a day or an hour), `windowMs` how long a "new in" window is
      range: { from: range.from, to: range.to, days: days.length, step: range.step, windowDays: range.windowDays, windowMs: range.windowMs, custom: range.custom },
      // (named for the default; with a custom range it holds those days or hours: the start of each, a day or an instant)
      series14d: {
        days,
        scans: bucket(scanRows as Array<{ createdAt: Date }>),
        findings: bucket(findingRows as Array<{ createdAt: Date }>),
        users: bucket(userRows as Array<{ createdAt: Date }>),
        organizations: bucket(orgRows as Array<{ createdAt: Date }>),
        workspaces: bucket(workspaceRows as Array<{ createdAt: Date }>),
        targets: bucket(targetRows as Array<{ createdAt: Date }>),
      },
      findingsBySeverity: (severityRows as Array<{ severity: string; _count: number }>).map((r) => ({ severity: r.severity, count: r._count })),
      scansByStatus: byStatus(scanStatusRows as Array<{ status: string; _count: number }>),
      recentUsers: (recentUsers as Array<Record<string, unknown>>).map((u) => {
        const m = (u.memberships as Array<{ role: string; organization: { name: string } }> | undefined)?.[0];
        return {
          id: u.id, name: u.name, email: u.email,
          organization: m?.organization?.name ?? null, role: m?.role ?? null,
          status: u.status, isPlatformAdmin: u.isPlatformAdmin === true,
          createdAt: u.createdAt, lastLoginAt: u.lastLoginAt,
        };
      }),
      health: {
        // Infrastructure checks (API/DB/Redis/storage) merged with the
        // HTTP service checks (AI/worker/web) — the Admin Panel's status
        // list is the whole deployment, not just this process's deps.
        status: Object.values({ ...health.checks, ...svc }).some((c) => c.status === "down") ? "degraded" : health.status,
        checks: { ...health.checks, ...svc },
      },
    };
  }
  /**
   * Users, organizations, subscriptions and revenue. Counts and sums only. Revenue is invoice references (see
   * dashboard-business.ts): plans hold no prices, so nothing is estimated from them.
   */
  private async business(now: Date) {
    const dayMs = 24 * 60 * 60 * 1000;
    const since30 = new Date(now.getTime() - 30 * dayMs);
    const since60 = new Date(now.getTime() - 60 * dayMs);
    // the same loose handle the billing service uses: these models are read through generic delegates
    const db = this.prisma as any;
    const [
      userStatus, active30d, verified, platformAdmins,
      orgLifecycle, demoOrgs, memberCounts,
      subscriptionRows, invoiceTotals, recentInvoices,
    ] = await Promise.all([
      db.user.groupBy({ by: ["status"], _count: true }),
      db.user.count({ where: { lastLoginAt: { gte: since30 } } }),
      db.user.count({ where: { emailVerifiedAt: { not: null } } }),
      db.user.count({ where: { isPlatformAdmin: true } }),
      db.organization.groupBy({ by: ["lifecycleStatus"], _count: true }),
      db.organization.count({ where: { isDemo: true } }),
      db.membership.groupBy({ by: ["organizationId"], where: { status: "ACTIVE" }, _count: true }),
      db.subscription.findMany({
        select: { organizationId: true, status: true, createdAt: true, planVersion: { select: { plan: { select: { productMode: true } } } } },
      }),
      db.billingInvoiceReference.groupBy({ by: ["currency", "status"], _sum: { amountCents: true }, _count: true }),
      db.billingInvoiceReference.findMany({
        where: { createdAt: { gte: since60 } },
        select: { organizationId: true, status: true, currency: true, amountCents: true, createdAt: true },
      }),
    ]);

    const subs = latestSubscriptions((subscriptionRows as Array<{ organizationId: string; status: string; createdAt: Date; planVersion?: { plan?: { productMode?: string } } | null }>).map(
      (r): SubscriptionRow => ({ organizationId: r.organizationId, status: r.status, createdAt: new Date(r.createdAt), productMode: r.planVersion?.plan?.productMode ?? null }),
    ));
    const modeByOrg = new Map([...subs.entries()].map(([org, s]) => [org, s.productMode]));
    const totals = (invoiceTotals as Array<{ currency: string | null; status: string; _sum: { amountCents: number | null }; _count: number }>).map(
      (r): InvoiceTotal => ({ currency: r.currency, status: r.status, amountCents: r._sum.amountCents, count: r._count }),
    );
    const recent = (recentInvoices as Array<{ organizationId: string; status: string; currency: string | null; amountCents: number | null; createdAt: Date }>).map(
      (r): InvoiceRow => ({ ...r, createdAt: new Date(r.createdAt) }),
    );

    return {
      users: {
        byStatus: countBy((userStatus as Array<{ status: string; _count: number }>).map((r) => ({ key: r.status, count: r._count }))),
        active30d, verified, platformAdmins,
      },
      organizations: {
        byLifecycle: countBy((orgLifecycle as Array<{ lifecycleStatus: string; _count: number }>).map((r) => ({ key: r.lifecycleStatus, count: r._count }))),
        ...teamSizes((memberCounts as Array<{ organizationId: string; _count: number }>).map((r) => ({ organizationId: r.organizationId, count: r._count }))),
        demo: demoOrgs,
      },
      subscriptions: summarizeSubscriptions(subs),
      revenue: summarizeRevenue({ totals, recent, modeByOrg, now }),
    };
  }
}
