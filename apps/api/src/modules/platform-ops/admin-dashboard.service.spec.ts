import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { AdminDashboardService } from "./admin-dashboard.service";

/* eslint-disable @typescript-eslint/no-explicit-any */

type Where = { createdAt?: { gte?: Date; lt?: Date } };
const inside = (at: Date, w?: Where) => !w?.createdAt || ((!w.createdAt.gte || at >= w.createdAt.gte) && (!w.createdAt.lt || at < w.createdAt.lt));

/** An in-memory double: every model holds rows with a createdAt, and count / findMany honour the createdAt bounds. */
function makeService(rows: Record<string, Date[]>) {
  const calls: Array<{ model: string; op: string; where?: Where }> = [];
  const model = (name: string) => ({
    count: async (args?: { where?: Where }) => { calls.push({ model: name, op: "count", where: args?.where }); return (rows[name] ?? []).filter((d) => inside(d, args?.where)).length; },
    findMany: async (args?: { where?: Where; take?: number }) => {
      calls.push({ model: name, op: "findMany", where: args?.where });
      return (rows[name] ?? []).filter((d) => inside(d, args?.where)).map((createdAt) => ({ createdAt, id: "x", name: "n", email: "e", status: "ACTIVE", memberships: [] }));
    },
    groupBy: async () => [],
  });
  const prisma: any = {
    organization: model("organization"), user: model("user"), workspace: model("workspace"), target: model("target"),
    scan: model("scan"), finding: model("finding"),
  };
  const health: any = { check: async () => ({ status: "ok", checks: { api: { status: "ok" } } }), serviceChecks: async () => ({}) };
  return { svc: new AdminDashboardService(prisma, health), calls };
}

/** What a call rejects with (null when it resolves). */
const rejection = async (p: Promise<unknown>) => { try { await p; } catch (e) { return e; } return null; };

const admin: any = { id: "u1", isPlatformAdmin: true };
const at = (iso: string) => new Date(iso);

describe("AdminDashboardService.dashboard date range", () => {
  it("keeps the last 14 days and 7 against 7 when no dates are given", async () => {
    const { svc } = makeService({ scan: [] });
    const out = await svc.dashboard(admin);
    expect(out.range.custom).toBe(false);
    expect(out.range.days).toBe(14);
    expect(out.range.windowDays).toBe(7);
    expect(out.range.windowMs).toBe(7 * 24 * 60 * 60 * 1000);
    expect(out.range.step).toBe("day");
    expect(out.series14d.days).toHaveLength(14);
  });

  it("builds the series and the windows from the chosen days only", async () => {
    const { svc } = makeService({
      scan: [
        at("2026-12-01T00:00:00Z"), at("2026-12-01T23:59:59Z"), at("2026-12-03T12:00:00Z"), // in the range: 2, 0, 1
        at("2026-11-30T23:59:59Z"), at("2026-11-28T09:00:00Z"), at("2026-11-27T00:00:00Z"), // the 4 days before (27th to 30th): 3
        at("2026-11-26T23:59:59Z"),                                                         // before those
        at("2026-12-05T00:00:00Z"),                                                         // after the range
      ],
    });
    const out = await svc.dashboard(admin, "2026-12-01", "2026-12-04");
    expect(out.range).toEqual({ from: "2026-12-01", to: "2026-12-04", days: 4, step: "day", windowDays: 4, windowMs: 4 * 24 * 60 * 60 * 1000, custom: true });
    expect(out.series14d.days).toEqual(["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]);
    expect(out.series14d.scans).toEqual([2, 0, 1, 0]);
    expect(out.windows.scans).toEqual({ cur: 3, prev: 3, deltaPct: 0 });
  });

  it("builds an hourly series from times, and the window before it is as long as the span", async () => {
    const { svc } = makeService({
      scan: [
        at("2026-12-01T10:00:00Z"), at("2026-12-01T10:59:59Z"), at("2026-12-01T12:30:00Z"), // in the span: points 0, 0, 2
        at("2026-12-01T09:59:59Z"), at("2026-12-01T08:00:00Z"),                             // the 4 hours before: 2
        at("2026-12-01T14:00:00Z"),                                                         // at `to`: not in
      ],
    });
    const out = await svc.dashboard(admin, "2026-12-01T10:00:00.000Z", "2026-12-01T14:00:00.000Z");
    expect(out.range).toEqual({ from: "2026-12-01T10:00:00.000Z", to: "2026-12-01T14:00:00.000Z", days: 4, step: "hour", windowDays: 1, windowMs: 4 * 60 * 60 * 1000, custom: true });
    expect(out.series14d.days).toEqual(["2026-12-01T10:00:00.000Z", "2026-12-01T11:00:00.000Z", "2026-12-01T12:00:00.000Z", "2026-12-01T13:00:00.000Z"]);
    expect(out.series14d.scans).toEqual([2, 0, 1, 0]);
    expect(out.windows.scans).toEqual({ cur: 3, prev: 2, deltaPct: 50 });
  });

  it("gives no percentage when the days before are empty", async () => {
    const { svc } = makeService({ user: [at("2026-12-02T10:00:00Z")] });
    const out = await svc.dashboard(admin, "2026-12-01", "2026-12-04");
    expect(out.windows.users).toEqual({ cur: 1, prev: 0, deltaPct: null });
  });

  it("refuses a bad range with a 400 and reads nothing", async () => {
    const { svc, calls } = makeService({});
    expect(await rejection(svc.dashboard(admin, "2026-12-10", "2026-12-01"))).toBeInstanceOf(BadRequestException);
    expect(await rejection(svc.dashboard(admin, "2026-12-01", undefined))).toBeInstanceOf(BadRequestException);
    expect(await rejection(svc.dashboard(admin, "2026-12-01T10:00:00Z", "2026-12-01T10:20:00Z"))).toBeInstanceOf(BadRequestException);
    expect(await rejection(svc.dashboard(admin, "2026-12-01T10:00:00Z", "2026-12-02"))).toBeInstanceOf(BadRequestException);
    expect(calls).toHaveLength(0);
  });

  it("is for platform administrators only", async () => {
    const { svc } = makeService({});
    expect(await rejection(svc.dashboard({ id: "u2", isPlatformAdmin: false } as any, "2026-12-01", "2026-12-04"))).toBeInstanceOf(ForbiddenException);
  });
});
