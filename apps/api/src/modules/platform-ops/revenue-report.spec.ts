import { lastMonths, monthKey, organizationIdsShown, summarizeRevenueReport, summarizeSubscriptionHealth, windowStart, type ReportInvoice, type ReportSubscription } from "./revenue-report";

const now = new Date("2026-12-06T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);
const names = new Map([["a", "Acme"], ["b", "Globex"], ["c", "Initech"]]);

describe("months", () => {
  it("lists twelve months ending with this one", () => {
    const m = lastMonths(now);
    expect(m.length).toBe(12);
    expect(m[0]).toBe("2026-01");
    expect(m[11]).toBe("2026-12");
    expect(lastMonths(new Date("2026-02-10T00:00:00Z"))[0]).toBe("2025-03");
  });
  it("starts the window on the first of the oldest month", () => {
    expect(windowStart(now).toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(monthKey(new Date("2026-01-31T23:59:59Z"))).toBe("2026-01");
  });
});

let n = 0;
const inv = (org: string, status: string, cents: number | null, ago: number, currency: string | null = "USD", extra: Partial<ReportInvoice> = {}): ReportInvoice => ({
  id: `i${++n}`, organizationId: org, provider: "stripe", status, currency, amountCents: cents, periodEnd: null, createdAt: daysAgo(ago), ...extra,
});

describe("summarizeRevenueReport", () => {
  const invoices = [
    inv("a", "paid", 10_000, 3), inv("b", "PAID", 30_000, 10), inv("a", "paid", 5_000, 45), inv("c", "paid", 2_000, 200),
    inv("a", "open", 4_000, 20), inv("b", "past_due", 6_000, 90), inv("a", "void", 99_000, 5), inv("a", "paid", 700, 2, "EUR"), inv("a", "paid", null, 2),
  ];
  const out = summarizeRevenueReport({
    invoices, now, names, truncated: false,
    modeByOrg: new Map<string, string | null>([["a", "SAAS"], ["b", "ENTERPRISE"]]),
    totals: [
      { currency: "USD", status: "paid", amountCents: 47_000, count: 4 },
      { currency: "USD", status: "open", amountCents: 10_000, count: 2 },
      { currency: "USD", status: "void", amountCents: 99_000, count: 1 },
      { currency: "EUR", status: "paid", amountCents: 700, count: 1 },
      { currency: null, status: "paid", amountCents: null, count: 1 },
    ],
  });
  const usd = out.currencies[0];

  it("puts the currency with the most paid first and never mixes them", () => {
    expect(out.currencies.map((c) => c.currency)).toEqual(["USD", "EUR"]);
    expect(out.currencies[1].paid12m).toBe(700);
  });
  it("buckets paid money by month, in the right slots", () => {
    expect(usd.monthly.length).toBe(12);
    expect(usd.monthly[11]).toBe(10_000); // 3 days ago: December 3
    expect(usd.monthly[10]).toBe(30_000); // 10 days ago: November 26
    expect(usd.monthly[9]).toBe(5_000); // 45 days ago: October 22
    expect(usd.monthly[4]).toBe(2_000); // 200 days ago: May 20
    expect(usd.paid12m).toBe(47_000);
  });
  it("compares the last 30 days with the 30 before", () => {
    expect(usd.paid30).toBe(40_000);
    expect(usd.paidPrev30).toBe(5_000);
  });
  it("takes all-time and outstanding from the totals, and leaves out voided invoices", () => {
    expect(usd.paidTotal).toBe(47_000);
    expect(usd.outstanding).toBe(10_000);
    expect(out.invoices).toEqual({ total: 8, unpriced: 1, paid: 6, outstanding: 2, voided: 1, truncated: false });
  });
  it("splits by plan type and ranks organizations", () => {
    expect(usd.byModel).toEqual([
      { model: "ENTERPRISE", paid30: 30_000, paid12m: 30_000 },
      { model: "SAAS", paid30: 10_000, paid12m: 15_000 },
      { model: "UNASSIGNED", paid30: 0, paid12m: 2_000 },
    ]);
    expect(usd.topOrganizations.map((o) => [o.name, o.paid12m, o.invoices])).toEqual([["Globex", 30_000, 1], ["Acme", 15_000, 2], ["Initech", 2_000, 1]]);
  });
  it("lists outstanding invoices oldest first and recent ones newest first", () => {
    expect(usd.outstandingList.map((l) => [l.organization, l.status, l.ageDays])).toEqual([["Globex", "past_due", 90], ["Acme", "open", 20]]);
    expect(usd.recent[0].ageDays).toBe(3);
    expect(usd.recent.some((l) => l.status === "void")).toBe(false);
  });
  it("is empty without invoices", () => {
    const e = summarizeRevenueReport({ invoices: [], totals: [], modeByOrg: new Map(), names, now, truncated: true });
    expect(e.currencies).toEqual([]);
    expect(e.invoices.truncated).toBe(true);
  });
});

describe("summarizeSubscriptionHealth", () => {
  const day = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const sub = (org: string, status: string, over: Partial<ReportSubscription> = {}): ReportSubscription => ({
    organizationId: org, status, createdAt: daysAgo(100), startedAt: daysAgo(100), currentPeriodEnd: day(20), trialEndsAt: null,
    cancelAtPeriodEnd: false, cancelledAt: null, planCode: "pro", planName: "Pro", productMode: "SAAS", ...over,
  });
  const rows = [
    sub("a", "EXPIRED", { createdAt: daysAgo(300), startedAt: daysAgo(300) }),
    sub("a", "ACTIVE", { currentPeriodEnd: day(5), startedAt: daysAgo(10), createdAt: daysAgo(10) }),
    sub("b", "ACTIVE", { currentPeriodEnd: day(3), cancelAtPeriodEnd: true, planCode: "ent", planName: "Enterprise", productMode: "ENTERPRISE" }),
    sub("c", "PAST_DUE", { currentPeriodEnd: day(-2) }),
    sub("d", "TRIALING", { trialEndsAt: day(4), currentPeriodEnd: day(4) }),
    sub("e", "CANCELLED", { cancelledAt: daysAgo(6) }),
  ];
  const out = summarizeSubscriptionHealth(rows, names, now);
  it("counts each organization's newest subscription per plan", () => {
    expect(out.plans.map((p) => [p.code, p.active, p.trialing, p.pastDue, p.ended])).toEqual([["pro", 1, 1, 1, 1], ["ent", 1, 0, 0, 0]]);
  });
  it("finds what changes in the next 14 days and in the last 30", () => {
    expect(out.next14).toEqual({ trialsEnding: 1, renewals: 1, endings: 1 });
    expect(out.last30).toEqual({ started: 1, cancelled: 1 });
  });
  it("lists past-due organizations with names", () => {
    expect(out.pastDue.map((p) => [p.name, p.plan])).toEqual([["Initech", "Pro"]]);
  });
  it("names the organizations a screen will show", () => {
    const report = summarizeRevenueReport({ invoices: [inv("a", "paid", 1, 1)], totals: [], modeByOrg: new Map(), names, now, truncated: false });
    expect(organizationIdsShown(report, out).sort()).toEqual(["a", "c"]);
  });
});
