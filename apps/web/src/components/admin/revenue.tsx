"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Delta, modeLabel } from "@/components/admin/business";
import { AreaChart, ArcGauge, DonutChart, SegStrip, TickRow, monthLabel, sparkSummary } from "@/components/admin/charts";
import { formatCount, formatDate, formatMoney, formatMoneyCompact, formatRelative, humanize } from "@/components/admin/format";
import { CoinIcon, LayersIcon, PulseIcon, TicketIcon, ArrowUpRightIcon, type IconProps } from "@/components/admin/icons";
import type { Layout } from "@/components/admin/layout";
import { SortGroup, useScreenLayout } from "@/components/admin/sortable";
import { Button, Callout, Card, PageTitle, Pill, SectionLabel, Segmented, TabLabel, TableWrap, Tabs, Td, TextLink, Th, Tile } from "@/components/admin/primitives";
import { EmptyBlock, Section, Skeleton } from "@/components/admin/states";
import type { RevenueCurrencyReport, RevenueInvoiceLine, RevenueReport } from "@/components/admin/types";
import { cn } from "@/lib/utils";
import { useAdminData } from "@/components/admin/use-admin-data";

/**
 * The Revenue screen. Every figure is a sum of invoice records (plans carry no prices, so nothing is estimated),
 * kept per currency. "Paid" and "outstanding" follow each invoice's own status; see the API's revenue-report.ts.
 */

export function RevenueScreen() {
  const { state, reload } = useAdminData<RevenueReport>("/platform/revenue");
  return (
    <div>
      <PageTitle
        title="Revenue"
        lead="Invoices recorded by billing, per currency."
        actions={
          <>
            {state.status === "ready" ? <span className="hidden text-sm tabular-nums text-zs-muted min-[480px]:inline">Updated {formatRelative(state.data.generatedAt)}</span> : null}
            <Button variant="primary" onClick={reload} disabled={state.status === "loading"}>Refresh</Button>
          </>
        }
      />
      <Section state={state} onRetry={reload} loading={<RevenueSkeleton />}>
        {(r) => <RevenueBody r={r} onRefresh={reload} />}
      </Section>
    </div>
  );
}

function RevenueSkeleton() {
  return (
    <div className="grid gap-8" aria-busy="true">
      <div className="grid gap-3"><Skeleton className="h-5 w-24" />
        <div className="flex gap-3 min-[820px]:gap-4"><Skeleton className="h-[170px] min-w-0 flex-1" /><Skeleton className="h-[170px] min-w-0 flex-1" /><Skeleton className="hidden h-[170px] min-w-0 min-[820px]:block min-[820px]:flex-1" /></div>
        <div className="flex flex-wrap gap-4"><Skeleton className="h-[620px] min-w-0 flex-[2_1_520px]" /><Skeleton className="h-[440px] min-w-0 flex-[1_1_300px]" /></div>
      </div>
      <div className="grid gap-3"><Skeleton className="h-5 w-40" />
        <div className="flex flex-wrap gap-4"><Skeleton className="h-[400px] min-w-0 flex-[1_1_340px]" /><Skeleton className="h-[400px] min-w-0 flex-[1_1_300px]" /><Skeleton className="h-[400px] min-w-0 flex-[1_1_260px]" /></div>
      </div>
      <div className="grid gap-3"><Skeleton className="h-5 w-28" /><Skeleton className="h-[360px]" /></div>
    </div>
  );
}

/** A card's title: small and medium weight, so the figure or the chart under it is what the eye meets first. */
function Title({ id, children, right, note, icon: Icon }: { id: string; children: ReactNode; right?: ReactNode; note?: ReactNode; icon?: (p: IconProps) => JSX.Element }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 id={id} tabIndex={-1} className="flex items-center gap-2 text-[15px] font-medium leading-snug text-zs-text">{Icon ? <Icon className="size-4 flex-none text-zs-muted" /> : null}{children}</h3>
        {note ? <p className="mt-0.5 text-xs leading-relaxed text-zs-dim">{note}</p> : null}
      </div>
      {right ? <div className="flex-none">{right}</div> : null}
    </div>
  );
}

/** A quiet round-cornered tag, for a range or a currency. */
const Tag = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex min-h-8 items-center whitespace-nowrap rounded-full border border-[rgb(var(--zs-btn-line))] bg-zs-inset px-3 text-xs text-zs-muted">{children}</span>
);

/** The change on the 30 days before, green when up and red when down: for money, more is the good direction. */
function Change({ w, span }: { w: { cur: number; prev: number; deltaPct: number | null }; span: string }) {
  if (w.deltaPct === null || w.deltaPct === 0) return <Delta w={w} span={span} />;
  const up = w.deltaPct > 0;
  return (
    <span className={cn("inline-flex min-h-7 items-center gap-1 whitespace-nowrap rounded-full px-3 text-sm tabular-nums", up ? "zs-chip-up" : "zs-chip-down")}>
      <span aria-hidden="true">{up ? "↗" : "↘"}</span>{Math.abs(w.deltaPct)}%<span className="sr-only">{up ? " up" : " down"} on the {span} before</span>
    </span>
  );
}

function window(cur: number, prev: number) {
  return { cur, prev, deltaPct: prev === 0 ? null : Math.round(((cur - prev) / prev) * 100) };
}

const PILL_TONE = (line: RevenueInvoiceLine, paid: boolean) => (paid ? "ok" : line.ageDays > 30 ? "err" : "warn") as "ok" | "err" | "warn";

function InvoiceTable({ label, lines, currency, paid }: { label: string; lines: RevenueInvoiceLine[]; currency: string; paid?: boolean }) {
  return (
    <TableWrap label={label} minWidth={720}>
      <thead><tr><Th>Organization</Th><Th>Status</Th><Th>Amount</Th><Th>Recorded</Th><Th>Age</Th><Th>Period ends</Th><Th>Provider</Th></tr></thead>
      <tbody>
        {lines.map((l) => {
          const isPaid = paid ?? /^(paid|succeeded|settled|complete|completed)$/i.test(l.status.trim());
          return (
            <tr key={l.id}>
              <Td className="font-medium text-zs-text">{l.organization}</Td>
              <Td><Pill tone={PILL_TONE(l, isPaid)}>{humanize(l.status)}</Pill></Td>
              <Td className="whitespace-nowrap text-zs-text">{formatMoney(l.amountCents, currency)}</Td>
              <Td className="whitespace-nowrap">{formatDate(l.createdAt)}</Td>
              <Td className="whitespace-nowrap">{l.ageDays === 0 ? "today" : `${formatCount(l.ageDays)} ${l.ageDays === 1 ? "day" : "days"}`}</Td>
              <Td className="whitespace-nowrap">{l.periodEnd ? formatDate(l.periodEnd) : "—"}</Td>
              <Td>{humanize(l.provider)}</Td>
            </tr>
          );
        })}
      </tbody>
    </TableWrap>
  );
}

/**
 * The order the screen starts in: the four sections, and the cards of each row. Hold a card (or a section's label) and move it to
 * put it elsewhere in its own row; the order is kept on this device (SortGroup). The attention line and the note at the foot stay put.
 */
function revenueSpec(hasCurrency: boolean): Layout {
  return {
    sections: ["revenue", ...(hasCurrency ? ["sources", "collections"] : []), "subscriptions"],
    lists: { figures: ["paid", "outstanding", "average"], headline: ["trend", "side"], sources: ["models", "top", "best"], subs: ["plans", "coming"] },
  };
}
const LABELS: Record<string, string> = {
  revenue: "Revenue", sources: "Where it comes from", collections: "Collections", subscriptions: "Subscriptions", paid: "Paid, 12 months", outstanding: "Outstanding",
  average: "Average invoice", trend: "Paid, last 30 days", side: "Collection", models: "By plan type", top: "Top organizations", best: "Best month", plans: "Subscriptions by plan", coming: "Coming up",
};
const labelOf = (id: string) => LABELS[id] ?? id;

function RevenueBody({ r, onRefresh }: { r: RevenueReport; onRefresh: () => void }) {
  const hasCurrency = r.currencies.length > 0;
  const spec = useMemo(() => revenueSpec(hasCurrency), [hasCurrency]);
  const { layout, change } = useScreenLayout("revenue", spec);
  const setList = (id: string) => (next: string[]) => change({ ...layout, lists: { ...layout.lists, [id]: next } });
  const [code, setCode] = useState(r.currencies[0]?.currency ?? "");
  const c: RevenueCurrencyReport | null = r.currencies.find((x) => x.currency === code) ?? r.currencies[0] ?? null;
  const s = r.subscriptions;
  const overdue = c ? c.outstandingList.filter((l) => l.ageDays > 30) : [];
  const attention: string[] = [];
  if (overdue.length > 0 && c) attention.push(`${formatCount(overdue.length)} ${overdue.length === 1 ? "invoice" : "invoices"} open over 30 days (${formatMoney(overdue.reduce((n, l) => n + l.amountCents, 0), c.currency)})`);
  if (s.pastDue.length > 0) attention.push(`${formatCount(s.pastDue.length)} ${s.pastDue.length === 1 ? "subscription" : "subscriptions"} past due`);

  return (
    <div className="grid gap-8">
      {attention.length > 0 ? (
        <Callout tone="warn" title="Needs attention" action={<TextLink href={overdue.length > 0 ? "#collections" : "#subscriptions"}>{overdue.length > 0 ? "See invoices →" : "See subscriptions →"}</TextLink>}>
          {attention.join(" · ")}
        </Callout>
      ) : null}

      <SortGroup ids={layout.sections} onReorder={(next) => change({ ...layout, sections: next })} handle labelOf={labelOf} className="grid gap-8">
        {(section) => section === "revenue" ? (
          <div className="grid gap-3">
            <SectionLabel drag id="sec-revenue" right={r.currencies.length > 1 ? <Segmented scroll label="Currency shown" value={c?.currency ?? ""} onChange={setCode} options={r.currencies.map((x) => ({ id: x.currency, label: x.currency }))} /> : undefined}>Revenue</SectionLabel>
            {c === null ? (
              <Card labelledBy="h-rev-none">
                <Title id="h-rev-none">No priced invoices yet</Title>
                <div className="mt-4"><EmptyBlock title="Nothing to total" action={<Button onClick={onRefresh}>Check again</Button>}>Revenue appears once billing records an invoice with an amount and a currency.</EmptyBlock></div>
              </Card>
            ) : <Headline c={c} months={r.months} truncated={r.invoices.truncated} counts={r.invoices} layout={layout} setList={setList} />}
          </div>
        ) : section === "sources" && c !== null ? (
          <div id="sources" className="grid scroll-mt-4 gap-3">
            <SectionLabel drag id="sec-sources">Where it comes from</SectionLabel>
            <Sources c={c} months={r.months} ids={layout.lists.sources} onReorder={setList("sources")} />
          </div>
        ) : section === "collections" && c !== null ? (
          <div id="collections" className="grid scroll-mt-4 gap-3">
            <SectionLabel drag id="sec-collections">Collections</SectionLabel>
            <Collections c={c} />
          </div>
        ) : (
          <div id="subscriptions" className="grid scroll-mt-4 gap-3">
            <SectionLabel drag id="sec-subscriptions">Subscriptions</SectionLabel>
            <SubscriptionSections r={r} ids={layout.lists.subs} onReorder={setList("subs")} />
          </div>
        )}
      </SortGroup>

      {r.invoices.unpriced > 0 ? (
        <p className="text-xs leading-relaxed text-zs-muted">
          {formatCount(r.invoices.unpriced)} {r.invoices.unpriced === 1 ? "invoice has" : "invoices have"} no amount or currency and is not counted anywhere on this screen. Voided invoices are left out.
        </p>
      ) : null}
    </div>
  );
}

/**
 * A row of cards that sits as a wrapping row from 820 px and, below that, swipes sideways with each card snapping to the
 * left edge and the next one peeking in, so a phone shows one card at a time without a long column of them. The row
 * reaches the page's edges (the negative margin undoes the page's padding) and is a labelled region a keyboard can scroll.
 */
function Swipe({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-8 md:scroll-px-8 md:px-8 min-[820px]:mx-0 min-[820px]:flex-wrap min-[820px]:snap-none min-[820px]:gap-4 min-[820px]:overflow-visible min-[820px]:px-0 min-[820px]:pb-0 [&::-webkit-scrollbar]:hidden"
    >
      {children}
    </div>
  );
}

/** A Swipe row whose cards can be rearranged: `grow` gives each card's share of the row from 820 px (a flex value). */
function SortSwipe({ label, ids, onReorder, grow, children }: { label: string; ids: string[]; onReorder: (next: string[]) => void; grow: Record<string, string>; children: (id: string) => ReactNode }) {
  return (
    <SortGroup
      ids={ids}
      onReorder={onReorder}
      labelOf={labelOf}
      groupProps={{ role: "region", "aria-label": label, tabIndex: 0 }}
      className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:-mx-8 md:scroll-px-8 md:px-8 min-[820px]:mx-0 min-[820px]:flex-wrap min-[820px]:snap-none min-[820px]:gap-4 min-[820px]:overflow-visible min-[820px]:px-0 min-[820px]:pb-0 [&::-webkit-scrollbar]:hidden"
      itemClass={Object.fromEntries(ids.map((id) => [id, cn("flex w-[78%] max-w-[340px] flex-none snap-start min-[820px]:w-auto min-[820px]:max-w-none", grow[id])]))}
    >
      {children}
    </SortGroup>
  );
}

/** One card of a Swipe row: about four fifths of the row on a phone, its own share of the row from 820 px (`grow` gives that share, as a flex value). */
function Slot({ grow, children }: { grow: string; children: ReactNode }) {
  return <div className={cn("flex w-[78%] max-w-[340px] min-w-0 flex-none snap-start min-[820px]:w-auto min-[820px]:max-w-none", grow)}>{children}</div>;
}

/** One of the three figures under the chart: a small label, then the figure large, then what it is made of. The arrow jumps to the part of the page it comes from. */
function Stat({ label, value, exact, note, href, to, icon: Icon }: {
  label: string; value: string; exact?: string; note?: ReactNode; href: string; to: string; icon: (p: IconProps) => JSX.Element;
}) {
  return (
    <Card className="flex w-full flex-col p-4 min-[480px]:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-[13px] text-zs-muted"><Icon className="size-4 flex-none" /><span className="truncate">{label}</span></p>
        <a href={href} aria-label={`Go to ${to}`} className="inline-flex size-9 flex-none items-center justify-center rounded-full border border-[rgb(var(--zs-btn-line))] bg-zs-inset text-zs-muted transition-colors duration-150 ease-out hover:bg-zs-hover hover:text-zs-text motion-reduce:transition-none [@media(pointer:coarse)]:size-11">
          <ArrowUpRightIcon width={16} height={16} />
        </a>
      </div>
      <p className="pt-6 text-[36px] font-medium leading-none tracking-tight tabular-nums text-zs-text min-[480px]:text-[40px]">{value}</p>
      <p className="mt-3 text-xs leading-relaxed tabular-nums text-zs-dim">{exact ? <span className="text-zs-muted">{exact}</span> : null}{exact && note ? " · " : ""}{note}</p>
    </Card>
  );
}

/** How much of what was invoiced has been paid, as a half-ring gauge with the two amounts under it. It sits beside the chart from 820 px and as the first card of the swipe row below that. */
function Collected({ id, c, collected }: { id: string; c: RevenueCurrencyReport; collected: number | null }) {
  const cur = c.currency;
  return (
    <Card labelledBy={id} className="flex w-full flex-1 flex-col p-4 min-[480px]:p-6">
      <Title id={id} right={<Tag>All time</Tag>}>Collected</Title>
      <div className="my-6 flex flex-1 items-center">
        {collected === null
          ? <div className="w-full"><EmptyBlock title="Nothing invoiced yet" /></div>
          : <ArcGauge pct={collected} label="Collected" caption="paid of invoiced" />}
      </div>
      <ul className="grid border-t border-zs-line pt-2 text-sm">
        <li className="flex items-center justify-between gap-3 py-2.5"><span className="flex items-center gap-2 text-zs-muted"><span aria-hidden="true" className="size-2.5 rounded-full bg-zs-ok" />Paid</span><b className="font-semibold tabular-nums text-zs-text">{formatMoney(c.paidTotal, cur)}</b></li>
        <li className="flex items-center justify-between gap-3 border-t border-zs-line py-2.5"><span className="flex items-center gap-2 text-zs-muted"><span aria-hidden="true" className="size-2.5 rounded-full bg-zs-warn" />Outstanding</span><b className="font-semibold tabular-nums text-zs-text">{formatMoney(c.outstanding, cur)}</b></li>
      </ul>
    </Card>
  );
}

/** How many invoices are paid, outstanding and voided (every currency, all time), as three meters of small ticks. */
function InvoiceStatus({ id, counts }: { id: string; counts: RevenueReport["invoices"] }) {
  const total = Math.max(counts.paid + counts.outstanding + counts.voided, 1);
  const rows = [
    { label: "Paid", n: counts.paid, color: "rgb(var(--zs-ok))" },
    { label: "Outstanding", n: counts.outstanding, color: "rgb(var(--zs-warn))" },
    { label: "Voided", n: counts.voided, color: "rgb(var(--zs-muted))" },
  ];
  return (
    <Card labelledBy={id} className="flex w-full flex-1 flex-col p-4 min-[480px]:p-6">
      <Title id={id} right={<Tag>All time</Tag>}>Invoice status</Title>
      <ul className="mt-6 grid">
        {rows.map((r) => <TickRow key={r.label} label={r.label} value={r.n} max={total} color={r.color} display={`${formatCount(r.n)} · ${shareOf(r.n, total)}`} />)}
      </ul>
      <p className="mt-auto pt-4 text-xs leading-relaxed text-zs-dim">Counted across every currency. {counts.unpriced > 0 ? `${formatCount(counts.unpriced)} without an amount or currency ${counts.unpriced === 1 ? "is" : "are"} left out of the money figures.` : ""}</p>
    </Card>
  );
}

/**
 * The top of the screen: the three small figures, then one big card with the last 30 days of paid money as a large figure and the
 * month-by-month chart right under it, beside how much of what was invoiced has been collected (on a phone those two cards follow as a row).
 */
function Headline({ c, months: keys, truncated, counts, layout, setList }: { c: RevenueCurrencyReport; months: string[]; truncated: boolean; counts: RevenueReport["invoices"]; layout: Layout; setList: (id: string) => (next: string[]) => void }) {
  const cur = c.currency;
  const { average } = sparkSummary(c.monthly);
  const avgInvoice = c.paidInvoices12m > 0 ? Math.round(c.paid12m / c.paidInvoices12m) : null;
  const invoiced = c.paidTotal + c.outstanding;
  const collected = invoiced > 0 ? (c.paidTotal / invoiced) * 100 : null;
  const now = c.monthly.length - 1;
  const big = (n: number) => formatMoneyCompact(n, cur, 2);
  const shortMonth = (key: string) => monthLabel(key).split(" ")[0];
  return (
    <>
      <SortSwipe
        label="Revenue figures, swipe sideways"
        ids={layout.lists.figures}
        onReorder={setList("figures")}
        grow={{ paid: "min-[820px]:flex-[1_1_220px]", outstanding: "min-[820px]:flex-[1_1_220px]", average: "min-[820px]:flex-[1_1_220px]" }}
      >
        {(id) => id === "paid" ? (
          <Stat label="Paid, 12 months" value={big(c.paid12m)} exact={formatMoney(c.paid12m, cur)} icon={PulseIcon} href="#revenue-trend" to="the monthly chart"
            note={`${formatCount(c.paidInvoices12m)} ${c.paidInvoices12m === 1 ? "invoice" : "invoices"}`} />
        ) : id === "outstanding" ? (
          <Stat label="Outstanding" value={big(c.outstanding)} exact={formatMoney(c.outstanding, cur)} icon={TicketIcon} href="#collections" to="the invoices" note="not yet paid" />
        ) : (
          <Stat label="Average invoice" value={avgInvoice === null ? "—" : big(avgInvoice)} exact={avgInvoice === null ? undefined : formatMoney(avgInvoice, cur)} icon={LayersIcon} href="#sources" to="where revenue comes from" note="paid, 12 months" />
        )}
      </SortSwipe>

      <SortGroup
        ids={layout.lists.headline}
        onReorder={setList("headline")}
        labelOf={labelOf}
        className="flex flex-wrap items-stretch gap-3 min-[480px]:gap-4"
        itemClass={{ trend: "flex-[2_1_520px]", side: "hidden flex-[1_1_300px] min-[820px]:block" }}
      >
        {(id) => id === "trend" ? (
          <Card id="revenue-trend" labelledBy="h-trend" className="flex scroll-mt-4 flex-col p-4 min-[480px]:p-6">
            <Title id="h-trend" icon={CoinIcon} right={<Tag>{cur}</Tag>}>Paid, last 30 days</Title>
            <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span className="text-[44px] font-medium leading-none tracking-tight tabular-nums text-zs-text min-[480px]:text-[60px]">{big(c.paid30)}</span>
              <Change w={window(c.paid30, c.paidPrev30)} span="30 days" />
            </p>
            <p className="mt-2.5 text-xs tabular-nums text-zs-dim"><span className="text-zs-muted">{formatMoney(c.paid30, cur)}</span> · {formatMoney(c.paidPrev30, cur)} in the 30 days before</p>
            <div className="mt-6 flex flex-1 flex-col"><AreaChart fill height={260} values={c.monthly} days={keys} unit="month" tickOf={shortMonth} label={`Paid ${cur}`} format={(n) => formatMoneyCompact(n, cur)} /></div>
            <p className="mt-3 text-xs text-zs-dim">Paid by month, last 12 months. The newest month is still running.{truncated ? " More than 20,000 invoices were recorded in the last 12 months, so these monthly figures use the newest 20,000; the totals are not affected." : ""}</p>
            <ul className="mt-4 grid grid-cols-3 gap-x-3 border-t border-zs-line pt-4 min-[480px]:gap-x-0 min-[480px]:divide-x min-[480px]:divide-zs-line">
              <li className="min-w-0 min-[480px]:pr-4"><Tile bare label="Average month" value={formatMoneyCompact(average, cur)} /></li>
              <li className="min-w-0 min-[480px]:px-4"><Tile bare label="This month" value={formatMoneyCompact(c.monthly[now] ?? 0, cur)} sub="so far" /></li>
              <li className="min-w-0 min-[480px]:pl-4"><Tile bare label="Last month" value={formatMoneyCompact(c.monthly[now - 1] ?? 0, cur)} /></li>
            </ul>
          </Card>
        ) : (
          <div className="flex flex-col gap-4">
            <Collected id="h-collected" c={c} collected={collected} />
            <InvoiceStatus id="h-invoice-status" counts={counts} />
          </div>
        )}
      </SortGroup>

      <div className="min-[820px]:hidden">
        <Swipe label="Collection, swipe sideways">
          <Slot grow=""><Collected id="h-collected-small" c={c} collected={collected} /></Slot>
          <Slot grow=""><InvoiceStatus id="h-invoice-status-small" counts={counts} /></Slot>
        </Swipe>
      </div>
    </>
  );
}

const MODE_COLOR: Record<string, string> = {
  ENTERPRISE: "rgb(var(--zs-violet))", SAAS: "rgb(var(--zs-accent))", SELF_HOSTED: "rgb(var(--zs-ok))", COMMUNITY: "rgb(var(--zs-warn))", UNASSIGNED: "rgb(var(--zs-muted))",
};

function Sources({ c, months: keys, ids, onReorder }: { c: RevenueCurrencyReport; months: string[]; ids: string[]; onReorder: (next: string[]) => void }) {
  const cur = c.currency;
  const orgMax = Math.max(0, ...c.topOrganizations.map((o) => o.paid12m));
  const { peak, total } = sparkSummary(c.monthly);
  const bestAt = c.monthly.indexOf(peak);
  const bestShare = total > 0 ? (peak / total) * 100 : 0;
  return (
    <SortSwipe
      label="Where revenue comes from, swipe sideways"
      ids={ids}
      onReorder={onReorder}
      grow={{ models: "min-[820px]:flex-[1_1_340px]", top: "min-[820px]:flex-[1_1_300px]", best: "min-[820px]:flex-[1_1_260px]" }}
    >
      {(id) => id === "models" ? (
        <Card labelledBy="h-rev-models" className="zs-donut-wrap w-full p-4 min-[480px]:p-5">
          <Title id="h-rev-models" right={<Tag>12 months</Tag>}>By plan type</Title>
          {c.byModel.length === 0 ? <div className="mt-4"><EmptyBlock title="Nothing paid yet" /></div> : (
            <div className="mt-5">
              <DonutChart
                label={`Paid in 12 months by plan type, ${cur}`}
                caption="paid"
                format={(n) => formatMoneyCompact(n, cur)}
                segments={c.byModel.map((m) => ({ name: modeLabel(m.model), n: m.paid12m, color: MODE_COLOR[m.model] ?? "rgb(var(--zs-muted))" }))}
              />
            </div>
          )}
          <p className="mt-4 text-xs leading-relaxed text-zs-dim">Plan type is the one on the organization's newest subscription.</p>
        </Card>
      ) : id === "top" ? (
        <Card labelledBy="h-rev-top" className="w-full p-4 min-[480px]:p-5">
          <Title id="h-rev-top" right={<Tag>12 months</Tag>}>Top organizations</Title>
          {c.topOrganizations.length === 0 ? <div className="mt-4"><EmptyBlock title="Nothing paid yet" /></div> : (
            <ul className="mt-5 grid">
              {c.topOrganizations.slice(0, 5).map((o) => (
                <TickRow key={o.organizationId} label={o.name} value={o.paid12m} max={orgMax} color="rgb(var(--zs-accent))"
                  display={`${formatMoney(o.paid12m, cur)} · ${c.paid12m > 0 ? shareOf(o.paid12m, c.paid12m) : "—"}`} />
              ))}
            </ul>
          )}
          <p className="mt-4 text-xs leading-relaxed text-zs-dim">Each one's share of everything paid in 12 months.</p>
        </Card>
      ) : (
        <section aria-labelledby="h-insight" className="zs-insight relative flex w-full min-w-0 flex-col rounded-xl p-4 min-[480px]:p-5">
          <h3 id="h-insight" className="inline-flex w-fit items-center rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">Best month</h3>
          {peak > 0 && bestAt >= 0 ? (
            <>
              <p className="mt-6 text-[26px] font-normal leading-[1.2] tracking-tight text-balance">
                {monthName(keys[bestAt])} brought in {formatMoneyCompact(peak, cur)}, <mark className="rounded-full bg-white/20 px-2.5 py-0.5 text-inherit">{shareOf(peak, total)}</mark> of what was paid in the last 12 months.
              </p>
              {bestAt === c.monthly.length - 1 ? <p className="mt-3 text-sm leading-relaxed">That is the month still running.</p> : null}
              <ul className="mt-6 grid grid-cols-2 gap-x-4 border-t border-white/20 pt-4">
                <li className="min-w-0"><p className="text-xs">Average month</p><p className="mt-1.5 text-lg font-semibold tabular-nums">{formatMoneyCompact(total / c.monthly.length, cur)}</p></li>
                <li className="min-w-0"><p className="text-xs">Months with a payment</p><p className="mt-1.5 text-lg font-semibold tabular-nums">{c.monthly.filter((v) => v > 0).length} of {c.monthly.length}</p></li>
              </ul>
              <div className="mt-auto pt-6"><SegStrip pct={bestShare} label={`${shareOf(peak, total)} of the 12 months' paid total came in ${monthName(keys[bestAt])}`} /></div>
            </>
          ) : <p className="mt-5 text-lg leading-snug">Nothing was paid in the last 12 months yet.</p>}
        </section>
      )}
    </SortSwipe>
  );
}

/** Outstanding and recent invoices in one card, outstanding first: it is the one that asks for action. */
function Collections({ c }: { c: RevenueCurrencyReport }) {
  const cur = c.currency;
  const [tab, setTab] = useState<"outstanding" | "recent">("outstanding");
  return (
    <Card padded={false} labelledBy="h-collections">
      <div className="p-4 pb-1 min-[480px]:p-5 min-[480px]:pb-1">
        <Title id="h-collections" note={tab === "outstanding" ? `${cur}, oldest first. Red is open for over 30 days.` : `${cur}, newest first.`}
          right={tab === "outstanding" ? <Tag>{formatMoney(c.outstanding, cur)} in total</Tag> : undefined}>Invoices</Title>
      </div>
      <div className="px-4 min-[480px]:px-5">
        <Tabs
          label="Invoices"
          idPrefix="inv"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "outstanding", label: <TabLabel count={c.outstandingList.length}>Outstanding</TabLabel> },
            { id: "recent", label: <TabLabel count={c.recent.length}>Recent</TabLabel> },
          ]}
        />
      </div>
      <div role="tabpanel" id="inv-panel-outstanding" aria-labelledby="inv-tab-outstanding" hidden={tab !== "outstanding"}>
        {c.outstandingList.length === 0 ? <div className="p-5"><EmptyBlock title="Nothing outstanding" /></div> : <InvoiceTable label="Outstanding invoices" lines={c.outstandingList} currency={cur} paid={false} />}
      </div>
      <div role="tabpanel" id="inv-panel-recent" aria-labelledby="inv-tab-recent" hidden={tab !== "recent"}>
        {c.recent.length === 0 ? <div className="p-5"><EmptyBlock title="No invoices yet" /></div> : <InvoiceTable label="Recent invoices" lines={c.recent} currency={cur} />}
      </div>
    </Card>
  );
}

/** A share of a total, in whole percent; under 1% says so rather than showing 0. */
const shareOf = (n: number, of: number): string => (n > 0 && n / of < 0.01 ? "<1%" : `${Math.round((n / of) * 100)}%`);

const monthName = (key: string | undefined): string => {
  const t = Date.parse(`${key ?? ""}-01T00:00:00Z`);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : (key ?? "—");
};

function SubscriptionSections({ r, ids, onReorder }: { r: RevenueReport; ids: string[]; onReorder: (next: string[]) => void }) {
  const s = r.subscriptions;
  const total = s.plans.reduce((n, p) => n + p.active + p.trialing + p.pastDue + p.ended, 0);
  return (
    <SortGroup ids={ids} onReorder={onReorder} labelOf={labelOf} className="flex flex-wrap items-stretch gap-4" itemClass={{ plans: "flex-[2_1_480px]", coming: "flex-[1_1_300px]" }}>
      {(id) => id === "plans" ? (
        <Card labelledBy="h-plans" padded={false}>
          <div className="p-4 pb-4 min-[480px]:p-5 min-[480px]:pb-4"><Title id="h-plans" note={total > 0 ? `${formatCount(total)} organizations, by their newest subscription` : undefined}>Subscriptions by plan</Title></div>
          {s.plans.length === 0 ? <div className="px-5 pb-5"><EmptyBlock title="No subscriptions yet" /></div> : (
            <TableWrap label="Subscriptions by plan" minWidth={560}>
              <thead><tr><Th>Plan</Th><Th>Type</Th><Th>Active</Th><Th>Trialing</Th><Th>Past due</Th><Th>Ended</Th></tr></thead>
              <tbody>
                {s.plans.map((p) => (
                  <tr key={p.code}>
                    <Td className="font-medium text-zs-text">{p.name}</Td>
                    <Td>{modeLabel(p.productMode)}</Td>
                    <Td className="text-zs-text">{formatCount(p.active)}</Td>
                    <Td>{formatCount(p.trialing)}</Td>
                    <Td>{p.pastDue > 0 ? <Pill tone="warn">{formatCount(p.pastDue)}</Pill> : "0"}</Td>
                    <Td>{formatCount(p.ended)}</Td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
          )}
        </Card>
      ) : (
        <Card labelledBy="h-coming" className="p-4 min-[480px]:p-5">
          <Title id="h-coming" note="Subscriptions, by their period end">Coming up</Title>
          <ul className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5">
            <li><Tile bare label="Renewing, 14 days" value={formatCount(s.next14.renewals)} /></li>
            <li><Tile bare label="Trials ending, 14 days" value={formatCount(s.next14.trialsEnding)} /></li>
            <li><Tile bare label="Ending at period end" value={formatCount(s.next14.endings)} sub="next 14 days" /></li>
            <li><Tile bare label="Started, 30 days" value={formatCount(s.last30.started)} sub={`${formatCount(s.last30.cancelled)} cancelled`} /></li>
          </ul>
          <h4 className="mt-6 border-t border-zs-line pt-4 text-sm font-medium text-zs-text">Past due</h4>
          {s.pastDue.length === 0 ? <p className="mt-3 text-sm text-zs-muted">No subscription is past due.</p> : (
            <ul className="mt-3 grid gap-2.5 text-sm">
              {s.pastDue.map((p) => (
                <li key={p.organizationId} className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="min-w-0 font-medium text-zs-text">{p.name}</span>
                  <span className="text-xs tabular-nums text-zs-muted">{p.plan} · period ended {formatDate(p.currentPeriodEnd)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </SortGroup>
  );
}
