import { countBy, invoiceState, latestSubscriptions, summarizeRevenue, summarizeSubscriptions, teamSizes } from "./dashboard-business";

const now = new Date("2026-12-06T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 24 * 60 * 60 * 1000);

describe("invoiceState", () => {
  it("reads the provider's free-text status", () => {
    expect(invoiceState("PAID")).toBe("paid");
    expect(invoiceState(" succeeded ")).toBe("paid");
    expect(invoiceState("void")).toBe("void");
    expect(invoiceState("Draft")).toBe("void");
    expect(invoiceState("OPEN")).toBe("outstanding");
    expect(invoiceState("past_due")).toBe("outstanding");
  });
});

describe("summarizeRevenue", () => {
  const modeByOrg = new Map<string, string | null>([["a", "SAAS"], ["b", "ENTERPRISE"], ["c", null]]);

  it("sums per currency, never across currencies, and splits the last 30 days from the 30 before", () => {
    const out = summarizeRevenue({
      now, modeByOrg,
      totals: [
        { currency: "usd", status: "paid", amountCents: 50_000, count: 4 },
        { currency: "USD", status: "OPEN", amountCents: 12_000, count: 1 },
        { currency: "EUR", status: "paid", amountCents: 9_000, count: 1 },
        { currency: "USD", status: "void", amountCents: 99_999, count: 2 },
        { currency: null, status: "paid", amountCents: 5_000, count: 1 },
      ],
      recent: [
        { organizationId: "a", status: "paid", currency: "USD", amountCents: 10_000, createdAt: daysAgo(3) },
        { organizationId: "b", status: "PAID", currency: "USD", amountCents: 30_000, createdAt: daysAgo(10) },
        { organizationId: "c", status: "paid", currency: "USD", amountCents: 2_000, createdAt: daysAgo(29) },
        { organizationId: "z", status: "paid", currency: "USD", amountCents: 7_000, createdAt: daysAgo(12) },
        { organizationId: "a", status: "paid", currency: "USD", amountCents: 8_000, createdAt: daysAgo(40) },
        { organizationId: "a", status: "paid", currency: "USD", amountCents: 1_000, createdAt: daysAgo(75) },
        { organizationId: "a", status: "open", currency: "USD", amountCents: 4_000, createdAt: daysAgo(2) },
        { organizationId: "a", status: "paid", currency: "EUR", amountCents: 9_000, createdAt: daysAgo(5) },
      ],
    });
    expect(out.invoices).toBe(7); // 4 + 1 + 1 + 1 unpriced; the 2 voided are left out
    expect(out.unpriced).toBe(1);
    expect(out.currencies.map((c) => c.currency)).toEqual(["USD", "EUR"]);
    const usd = out.currencies[0];
    expect(usd.paid30).toBe(49_000);
    expect(usd.paidPrev30).toBe(8_000);
    expect(usd.paidTotal).toBe(50_000);
    expect(usd.outstanding).toBe(12_000);
    expect(usd.invoices).toBe(5);
    expect(usd.byModel).toEqual([
      { model: "ENTERPRISE", paid30: 30_000 },
      { model: "SAAS", paid30: 10_000 },
      { model: "UNASSIGNED", paid30: 9_000 },
    ]);
    expect(out.currencies[1].paid30).toBe(9_000);
  });

  it("is empty when there are no invoices", () => {
    expect(summarizeRevenue({ now, modeByOrg, totals: [], recent: [] })).toEqual({ currencies: [], invoices: 0, unpriced: 0 });
  });
});

describe("subscriptions", () => {
  it("reads each organization's newest subscription", () => {
    const latest = latestSubscriptions([
      { organizationId: "a", status: "EXPIRED", createdAt: daysAgo(90), productMode: "SAAS" },
      { organizationId: "a", status: "ACTIVE", createdAt: daysAgo(10), productMode: "ENTERPRISE" },
      { organizationId: "b", status: "ACTIVE", createdAt: daysAgo(5), productMode: "SAAS" },
      { organizationId: "c", status: "PAST_DUE", createdAt: daysAgo(5), productMode: "SAAS" },
      { organizationId: "d", status: "ACTIVE", createdAt: daysAgo(1), productMode: null },
    ]);
    const out = summarizeSubscriptions(latest);
    expect(out.byStatus).toEqual({ ACTIVE: 3, PAST_DUE: 1 });
    expect(out.byModel).toEqual([
      { model: "ENTERPRISE", active: 1 }, { model: "SAAS", active: 1 }, { model: "UNASSIGNED", active: 1 },
    ]);
  });
});

describe("teamSizes and countBy", () => {
  it("counts solo organizations and teams", () => {
    expect(teamSizes([{ organizationId: "a", count: 1 }, { organizationId: "b", count: 4 }, { organizationId: "c", count: 1 }])).toEqual({ solo: 2, teams: 1 });
  });
  it("turns rows into a record", () => {
    expect(countBy([{ key: "ACTIVE", count: 3 }, { key: "SUSPENDED", count: 1 }])).toEqual({ ACTIVE: 3, SUSPENDED: 1 });
  });
});
