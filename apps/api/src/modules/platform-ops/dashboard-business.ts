/**
 * The business figures on the platform overview: users, organizations, subscriptions and revenue.
 *
 * Revenue here is what the database holds and nothing more. Plans carry no prices, so there is no "expected" or
 * "recurring" revenue to derive; the only money is BillingInvoiceReference rows (amount in minor units, currency,
 * and a provider status that is free text). An invoice counts as paid when its status says so, as outstanding when it
 * is still open, and is left out when it was voided. Amounts are never added across currencies.
 *
 * Pure functions: the service reads the rows, these turn them into the response, so they can be tested without a database.
 */

export type InvoiceState = "paid" | "void" | "outstanding";

const PAID = new Set(["paid", "succeeded", "settled", "complete", "completed"]);
const VOID = new Set(["void", "voided", "draft", "cancelled", "canceled", "uncollectible", "refunded"]);

export function invoiceState(status: string): InvoiceState {
  const s = status.trim().toLowerCase();
  if (PAID.has(s)) return "paid";
  if (VOID.has(s)) return "void";
  return "outstanding";
}

export interface InvoiceTotal { currency: string | null; status: string; amountCents: number | null; count: number }
export interface InvoiceRow { organizationId: string; status: string; currency: string | null; amountCents: number | null; createdAt: Date }
export interface SubscriptionRow { organizationId: string; status: string; createdAt: Date; productMode: string | null }

export const NO_PLAN = "UNASSIGNED";

/** The newest subscription of each organization: its state today, and the plan type it is on. */
export function latestSubscriptions(rows: SubscriptionRow[]): Map<string, SubscriptionRow> {
  const latest = new Map<string, SubscriptionRow>();
  for (const r of rows) {
    const seen = latest.get(r.organizationId);
    if (!seen || r.createdAt.getTime() > seen.createdAt.getTime()) latest.set(r.organizationId, r);
  }
  return latest;
}

export function summarizeSubscriptions(latest: Map<string, SubscriptionRow>) {
  const byStatus: Record<string, number> = {};
  const active = new Map<string, number>();
  for (const s of latest.values()) {
    byStatus[s.status] = (byStatus[s.status] ?? 0) + 1;
    if (s.status === "ACTIVE") active.set(s.productMode ?? NO_PLAN, (active.get(s.productMode ?? NO_PLAN) ?? 0) + 1);
  }
  const byModel = [...active.entries()].map(([model, n]) => ({ model, active: n })).sort((a, b) => b.active - a.active || a.model.localeCompare(b.model));
  return { byStatus, byModel };
}

export interface RevenueCurrency {
  currency: string;
  paid30: number; paidPrev30: number; paidTotal: number; outstanding: number; invoices: number;
  byModel: Array<{ model: string; paid30: number }>;
}

export function summarizeRevenue(input: {
  totals: InvoiceTotal[]; recent: InvoiceRow[]; modeByOrg: Map<string, string | null>; now: Date;
}) {
  const dayMs = 24 * 60 * 60 * 1000;
  const since30 = input.now.getTime() - 30 * dayMs;
  const since60 = input.now.getTime() - 60 * dayMs;
  const rows = new Map<string, RevenueCurrency & { models: Map<string, number> }>();
  const row = (currency: string) => {
    let r = rows.get(currency);
    if (!r) { r = { currency, paid30: 0, paidPrev30: 0, paidTotal: 0, outstanding: 0, invoices: 0, byModel: [], models: new Map() }; rows.set(currency, r); }
    return r;
  };

  let invoices = 0;
  let unpriced = 0;
  for (const t of input.totals) {
    const state = invoiceState(t.status);
    if (state === "void") continue;
    invoices += t.count;
    // an invoice with no amount or no currency has no money that can be added up
    if (!t.currency || t.amountCents === null) { unpriced += t.count; continue; }
    const r = row(t.currency.toUpperCase());
    r.invoices += t.count;
    if (state === "paid") r.paidTotal += t.amountCents;
    else r.outstanding += t.amountCents;
  }
  for (const inv of input.recent) {
    if (invoiceState(inv.status) !== "paid" || !inv.currency || inv.amountCents === null) continue;
    const at = inv.createdAt.getTime();
    if (at > input.now.getTime() || at <= since60) continue;
    const r = row(inv.currency.toUpperCase());
    if (at > since30) {
      r.paid30 += inv.amountCents;
      const model = input.modeByOrg.get(inv.organizationId) ?? NO_PLAN;
      r.models.set(model, (r.models.get(model) ?? 0) + inv.amountCents);
    } else {
      r.paidPrev30 += inv.amountCents;
    }
  }

  const currencies: RevenueCurrency[] = [...rows.values()].map(({ models, ...r }) => ({
    ...r,
    byModel: [...models.entries()].map(([model, paid30]) => ({ model, paid30 })).sort((a, b) => b.paid30 - a.paid30 || a.model.localeCompare(b.model)),
  }));
  // the currency with the most paid in 30 days first, then the most paid ever
  currencies.sort((a, b) => b.paid30 - a.paid30 || b.paidTotal - a.paidTotal || a.currency.localeCompare(b.currency));
  return { currencies, invoices, unpriced };
}

/** Organizations with one active member are solo; with more, teams. Organizations with no active member are in neither. */
export function teamSizes(activeMembersByOrg: Array<{ organizationId: string; count: number }>) {
  let solo = 0;
  let teams = 0;
  for (const m of activeMembersByOrg) {
    if (m.count === 1) solo += 1;
    else if (m.count > 1) teams += 1;
  }
  return { solo, teams };
}

export function countBy(rows: Array<{ key: string; count: number }>): Record<string, number> {
  return Object.fromEntries(rows.map((r) => [r.key, r.count]));
}
