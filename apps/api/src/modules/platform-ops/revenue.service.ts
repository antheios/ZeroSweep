import { Inject, Injectable } from "@nestjs/common";
import { PRISMA, type PrismaClientLike } from "../../prisma/prisma.module";
import type { RequestUser } from "../../common/decorators/auth.decorators";
import { latestSubscriptions, type InvoiceTotal } from "./dashboard-business";
import { requirePlatformPermission } from "./permissions";
import {
  REPORT_INVOICE_CAP, organizationIdsShown, summarizeRevenueReport, summarizeSubscriptionHealth, windowStart,
  type ReportInvoice, type ReportSubscription,
} from "./revenue-report";

/**
 * The Revenue screen of the admin console (deployment-level). Money here is invoice references only (plans hold no
 * prices): see revenue-report.ts for how a status is read and why nothing is estimated. Read-only; counts and sums
 * across organizations, plus organization names, no tenant content.
 */
@Injectable()
export class RevenueService {
  constructor(@Inject(PRISMA) private readonly prisma: PrismaClientLike) {}

  async revenue(user: RequestUser) {
    requirePlatformPermission(user, "VIEW_PLATFORM_HEALTH");
    const now = new Date();
    // the same loose handle the billing service uses: these models are read through generic delegates
    const db = this.prisma as any;

    const [invoiceRows, invoiceTotals, subscriptionRows] = await Promise.all([
      db.billingInvoiceReference.findMany({
        where: { createdAt: { gte: windowStart(now) } },
        orderBy: { createdAt: "desc" },
        take: REPORT_INVOICE_CAP + 1,
        select: { id: true, organizationId: true, provider: true, status: true, currency: true, amountCents: true, periodEnd: true, createdAt: true },
      }),
      db.billingInvoiceReference.groupBy({ by: ["currency", "status"], _sum: { amountCents: true }, _count: true }),
      db.subscription.findMany({
        select: {
          organizationId: true, status: true, createdAt: true, startedAt: true, currentPeriodEnd: true, trialEndsAt: true,
          cancelAtPeriodEnd: true, cancelledAt: true,
          planVersion: { select: { plan: { select: { code: true, name: true, productMode: true } } } },
        },
      }),
    ]);

    const truncated = (invoiceRows as unknown[]).length > REPORT_INVOICE_CAP;
    const invoices = (invoiceRows as Array<Omit<ReportInvoice, "createdAt" | "periodEnd"> & { createdAt: Date; periodEnd: Date | null }>)
      .slice(0, REPORT_INVOICE_CAP)
      .map((r): ReportInvoice => ({ ...r, createdAt: new Date(r.createdAt), periodEnd: r.periodEnd ? new Date(r.periodEnd) : null }));
    const totals = (invoiceTotals as Array<{ currency: string | null; status: string; _sum: { amountCents: number | null }; _count: number }>).map(
      (r): InvoiceTotal => ({ currency: r.currency, status: r.status, amountCents: r._sum.amountCents, count: r._count }),
    );
    const subs = (subscriptionRows as Array<{
      organizationId: string; status: string; createdAt: Date; startedAt: Date; currentPeriodEnd: Date; trialEndsAt: Date | null;
      cancelAtPeriodEnd: boolean; cancelledAt: Date | null; planVersion?: { plan?: { code?: string; name?: string; productMode?: string } } | null;
    }>).map((r): ReportSubscription => ({
      organizationId: r.organizationId, status: r.status, createdAt: new Date(r.createdAt), startedAt: new Date(r.startedAt),
      currentPeriodEnd: new Date(r.currentPeriodEnd), trialEndsAt: r.trialEndsAt ? new Date(r.trialEndsAt) : null,
      cancelAtPeriodEnd: r.cancelAtPeriodEnd, cancelledAt: r.cancelledAt ? new Date(r.cancelledAt) : null,
      planCode: r.planVersion?.plan?.code ?? null, planName: r.planVersion?.plan?.name ?? null, productMode: r.planVersion?.plan?.productMode ?? null,
    }));
    const modeByOrg = new Map([...latestSubscriptions(subs.map((s) => ({ organizationId: s.organizationId, status: s.status, createdAt: s.createdAt, productMode: s.productMode }))).entries()].map(([org, s]) => [org, s.productMode]));

    // Build once to learn which organizations the screen will name, fetch those names, then build again with them.
    const first = summarizeRevenueReport({ invoices, totals, modeByOrg, names: new Map(), now, truncated });
    const firstHealth = summarizeSubscriptionHealth(subs, new Map(), now);
    const ids = organizationIdsShown(first, firstHealth);
    const rows = ids.length === 0 ? [] : ((await db.organization.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })) as Array<{ id: string; name: string }>);
    const names = new Map(rows.map((o) => [o.id, o.name]));

    return {
      generatedAt: now.toISOString(),
      ...summarizeRevenueReport({ invoices, totals, modeByOrg, names, now, truncated }),
      subscriptions: summarizeSubscriptionHealth(subs, names, now),
    };
  }
}
