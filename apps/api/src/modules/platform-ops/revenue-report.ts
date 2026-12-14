import { NO_PLAN, invoiceState, type InvoiceTotal } from "./dashboard-business";

/**
 * The Revenue screen's figures. Same ground rules as the overview's (dashboard-business.ts): the only money in the
 * database is BillingInvoiceReference, plans carry no prices, amounts are never added across currencies, and an
 * invoice is paid, outstanding or voided according to its free-text status. Pure functions, so they can be tested
 * without a database.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
export const REPORT_MONTHS = 12;
/** More invoice rows than this in the last 12 months and the monthly figures are marked as cut short. */
export const REPORT_INVOICE_CAP = 20000;

export interface ReportInvoice {
  id: string; organizationId: string; provider: string; status: string;
  currency: string | null; amountCents: number | null; periodEnd: Date | null; createdAt: Date;
}
export interface ReportSubscription {
  organizationId: string; status: string; createdAt: Date; startedAt: Date; currentPeriodEnd: Date;
  trialEndsAt: Date | null; cancelAtPeriodEnd: boolean; cancelledAt: Date | null;
  planCode: string | null; planName: string | null; productMode: string | null;
}

/** "2026-12" for a date, read in UTC. */
export function monthKey(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** The last `count` months, oldest first, ending with the month of `now`. */
export function lastMonths(now: Date, count = REPORT_MONTHS): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) keys.push(monthKey(new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1))));
  return keys;
}

/** The first instant of the oldest month in the window. */
export function windowStart(now: Date, count = REPORT_MONTHS): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (count - 1), 1));
}

export interface TopOrganization { organizationId: string; name: string; paid12m: number; invoices: number; lastPaidAt: string }
export interface InvoiceLine { id: string; organizationId: string; organization: string; status: string; amountCents: number; provider: string; createdAt: string; periodEnd: string | null; ageDays: number }

export interface CurrencyReport {
  currency: string;
  monthly: number[];
  paid30: number; paidPrev30: number; paid12m: number; paidTotal: number; outstanding: number; invoices: number;
  paidInvoices12m: number;
  byModel: Array<{ model: string; paid30: number; paid12m: number }>;
  topOrganizations: TopOrganization[];
  outstandingList: InvoiceLine[];
  recent: InvoiceLine[];
}

export function summarizeRevenueReport(input: {
  invoices: ReportInvoice[]; totals: InvoiceTotal[]; modeByOrg: Map<string, string | null>;
  names: Map<string, string>; now: Date; truncated: boolean;
}) {
  const { now } = input;
  const months = lastMonths(now);
  const index = new Map(months.map((m, i) => [m, i]));
  const since30 = now.getTime() - 30 * DAY_MS;
  const since60 = now.getTime() - 60 * DAY_MS;
  const nameOf = (id: string) => input.names.get(id) ?? id;

  type Acc = CurrencyReport & { models: Map<string, { p30: number; p12: number }>; orgs: Map<string, { paid: number; n: number; last: number }>; outstandingRows: ReportInvoice[]; recentRows: ReportInvoice[] };
  const acc = new Map<string, Acc>();
  const get = (currency: string): Acc => {
    let a = acc.get(currency);
    if (!a) {
      a = { currency, monthly: months.map(() => 0), paid30: 0, paidPrev30: 0, paid12m: 0, paidTotal: 0, outstanding: 0, invoices: 0, paidInvoices12m: 0,
        byModel: [], topOrganizations: [], outstandingList: [], recent: [], models: new Map(), orgs: new Map(), outstandingRows: [], recentRows: [] };
      acc.set(currency, a);
    }
    return a;
  };

  const state = { paid: 0, outstanding: 0, void: 0 };
  let invoiceCount = 0;
  let unpriced = 0;
  for (const t of input.totals) {
    const s = invoiceState(t.status);
    state[s] += t.count;
    if (s === "void") continue;
    invoiceCount += t.count;
    if (!t.currency || t.amountCents === null) { unpriced += t.count; continue; }
    const a = get(t.currency.toUpperCase());
    a.invoices += t.count;
    if (s === "paid") a.paidTotal += t.amountCents;
    else a.outstanding += t.amountCents;
  }

  for (const inv of input.invoices) {
    const s = invoiceState(inv.status);
    if (s === "void" || !inv.currency || inv.amountCents === null) continue;
    const a = get(inv.currency.toUpperCase());
    const at = inv.createdAt.getTime();
    if (s === "outstanding") { a.outstandingRows.push(inv); a.recentRows.push(inv); continue; }
    a.recentRows.push(inv);
    const slot = index.get(monthKey(inv.createdAt));
    if (slot === undefined || at > now.getTime()) continue;
    a.monthly[slot] += inv.amountCents;
    a.paid12m += inv.amountCents;
    a.paidInvoices12m += 1;
    const model = input.modeByOrg.get(inv.organizationId) ?? NO_PLAN;
    const m = a.models.get(model) ?? { p30: 0, p12: 0 };
    m.p12 += inv.amountCents;
    if (at > since30) { a.paid30 += inv.amountCents; m.p30 += inv.amountCents; }
    else if (at > since60) a.paidPrev30 += inv.amountCents;
    a.models.set(model, m);
    const o = a.orgs.get(inv.organizationId) ?? { paid: 0, n: 0, last: 0 };
    o.paid += inv.amountCents; o.n += 1; o.last = Math.max(o.last, at);
    a.orgs.set(inv.organizationId, o);
  }

  const line = (inv: ReportInvoice): InvoiceLine => ({
    id: inv.id, organizationId: inv.organizationId, organization: nameOf(inv.organizationId), status: inv.status,
    amountCents: inv.amountCents ?? 0, provider: inv.provider, createdAt: inv.createdAt.toISOString(),
    periodEnd: inv.periodEnd ? inv.periodEnd.toISOString() : null,
    ageDays: Math.max(0, Math.floor((now.getTime() - inv.createdAt.getTime()) / DAY_MS)),
  });

  const currencies: CurrencyReport[] = [...acc.values()].map(({ models, orgs, outstandingRows, recentRows, ...a }) => ({
    ...a,
    byModel: [...models.entries()].map(([model, v]) => ({ model, paid30: v.p30, paid12m: v.p12 }))
      .sort((x, y) => y.paid12m - x.paid12m || x.model.localeCompare(y.model)),
    topOrganizations: [...orgs.entries()].map(([organizationId, v]) => ({ organizationId, name: nameOf(organizationId), paid12m: v.paid, invoices: v.n, lastPaidAt: new Date(v.last).toISOString() }))
      .sort((x, y) => y.paid12m - x.paid12m || x.name.localeCompare(y.name)).slice(0, 8),
    outstandingList: outstandingRows.sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime()).slice(0, 10).map(line),
    recent: recentRows.sort((x, y) => y.createdAt.getTime() - x.createdAt.getTime()).slice(0, 12).map(line),
  }));
  currencies.sort((x, y) => y.paid12m - x.paid12m || y.paidTotal - x.paidTotal || x.currency.localeCompare(y.currency));

  return { months, currencies, invoices: { total: invoiceCount, unpriced, paid: state.paid, outstanding: state.outstanding, voided: state.void, truncated: input.truncated } };
}

export interface PlanLine { code: string; name: string; productMode: string; active: number; trialing: number; pastDue: number; ended: number }
export interface AtRisk { organizationId: string; name: string; plan: string; currentPeriodEnd: string }

/** The newest subscription of each organization, then what is about to change in the next 14 days. */
export function summarizeSubscriptionHealth(rows: ReportSubscription[], names: Map<string, string>, now: Date) {
  const nameOf = (id: string) => names.get(id) ?? id;
  const latest = new Map<string, ReportSubscription>();
  for (const r of rows) {
    const seen = latest.get(r.organizationId);
    if (!seen || r.createdAt.getTime() > seen.createdAt.getTime()) latest.set(r.organizationId, r);
  }
  const t = now.getTime();
  const soon = t + 14 * DAY_MS;
  const since30 = t - 30 * DAY_MS;

  const plans = new Map<string, PlanLine>();
  let trialsEnding = 0;
  let renewals = 0;
  let endings = 0;
  const pastDue: AtRisk[] = [];
  for (const s of latest.values()) {
    const key = s.planCode ?? NO_PLAN;
    const p = plans.get(key) ?? { code: key, name: s.planName ?? "No plan", productMode: s.productMode ?? NO_PLAN, active: 0, trialing: 0, pastDue: 0, ended: 0 };
    if (s.status === "ACTIVE") p.active += 1;
    else if (s.status === "TRIALING") p.trialing += 1;
    else if (s.status === "PAST_DUE") p.pastDue += 1;
    else p.ended += 1;
    plans.set(key, p);

    const end = s.currentPeriodEnd.getTime();
    if (s.status === "TRIALING" && s.trialEndsAt && s.trialEndsAt.getTime() >= t && s.trialEndsAt.getTime() <= soon) trialsEnding += 1;
    if (s.status === "ACTIVE" && end >= t && end <= soon) { if (s.cancelAtPeriodEnd) endings += 1; else renewals += 1; }
    if (s.status === "PAST_DUE") pastDue.push({ organizationId: s.organizationId, name: nameOf(s.organizationId), plan: s.planName ?? "No plan", currentPeriodEnd: s.currentPeriodEnd.toISOString() });
  }
  let started30 = 0;
  let cancelled30 = 0;
  for (const r of rows) {
    if (r.startedAt.getTime() >= since30) started30 += 1;
    if (r.cancelledAt && r.cancelledAt.getTime() >= since30) cancelled30 += 1;
  }
  return {
    plans: [...plans.values()].sort((a, b) => b.active - a.active || b.trialing - a.trialing || a.name.localeCompare(b.name)),
    next14: { trialsEnding, renewals, endings },
    last30: { started: started30, cancelled: cancelled30 },
    pastDue: pastDue.sort((a, b) => a.currentPeriodEnd.localeCompare(b.currentPeriodEnd)).slice(0, 8),
  };
}

export function organizationIdsShown(
  report: ReturnType<typeof summarizeRevenueReport>, health: ReturnType<typeof summarizeSubscriptionHealth>,
): string[] {
  const ids = new Set<string>();
  for (const c of report.currencies) {
    for (const o of c.topOrganizations) ids.add(o.organizationId);
    for (const l of [...c.outstandingList, ...c.recent]) ids.add(l.organizationId);
  }
  for (const p of health.pastDue) ids.add(p.organizationId);
  return [...ids];
}
