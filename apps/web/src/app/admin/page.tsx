"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Delta, DonutCard, OrganizationsCard, UsersCard } from "@/components/admin/business";
import { AreaChart, sparkSummary } from "@/components/admin/charts";
import { DateRange, lastPointIsPartial, pointText, presetLabel, presetRange, rangeText, spanText, type PickedRange } from "@/components/admin/date-range";
import { formatCount, formatDate, formatRelative, formatShare, humanize } from "@/components/admin/format";
import type { Layout } from "@/components/admin/layout";
import { BuildingIcon, PulseIcon, ShieldCheckIcon, TriangleIcon, UsersIcon } from "@/components/admin/icons";
import { Button, Callout, Card, CardHead, Dot, Group, Kpi, KpiGrid, PageTitle, Pill, Segmented, StatTile, StatTiles, TableWrap, Td, TextLink, Th, toneText, kpiGridClass, type Tone } from "@/components/admin/primitives";
import { SortGroup, useScreenLayout } from "@/components/admin/sortable";
import { EmptyBlock, Section, Skeleton } from "@/components/admin/states";
import { checkKeys, checkName, needsAttention, nodeHealth, overallStatus } from "@/components/admin/status-list";
import type { DashboardData } from "@/components/admin/types";
import { useAdminData } from "@/components/admin/use-admin-data";
import { cn } from "@/lib/utils";

/**
 * Admin overview. Every value comes from GET /platform/dashboard — real row
 * counts and live health checks only; an empty table says so instead of
 * showing sample rows, and a failed load says so instead of showing zeros.
 * Above the numbers, a line names any service that is down or not configured and links to Platform ops.
 *
 * The page is a few big cards on a grid: the four platform counts; the activity chart with the system status beside it;
 * the cards that split a total (organizations, users, scans, findings); and the recent users. Money is on the Revenue screen.
 */

const SEVERITY_ORDER = ["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFO"];
/** Severity is the one place on this screen with several hues, and each one means something: warm for what needs action, grey for the rest. */
const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: "rgb(var(--zs-err))", HIGH: "rgb(var(--zs-sev-high))", MEDIUM: "rgb(var(--zs-warn))", LOW: "rgb(var(--zs-muted))", INFO: "rgb(var(--zs-dim))",
};
const NEUTRAL_BAR = "rgb(var(--zs-dim))";
const SCAN_ORDER = ["COMPLETED", "RUNNING", "QUEUED", "PENDING", "PAUSED", "FAILED", "CANCELLED"];
const SCAN_COLORS: Record<string, string> = {
  COMPLETED: "rgb(var(--zs-ok))", RUNNING: "rgb(var(--zs-accent))", QUEUED: "rgb(var(--zs-dim))", PENDING: "rgb(var(--zs-dim))",
  PAUSED: "rgb(var(--zs-warn))", FAILED: "rgb(var(--zs-err))", CANCELLED: "rgb(var(--zs-ctl-line))",
};

function sortBy<T>(rows: T[], key: (r: T) => string, order: string[]): T[] {
  const rank = (r: T) => { const i = order.indexOf(key(r)); return i === -1 ? order.length : i; };
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

function OverviewSkeleton() {
  const wide = "min-[1100px]:grid-cols-[minmax(0,1fr)_340px] min-[1280px]:grid-cols-[minmax(0,1fr)_380px]";
  return (
    <div className="grid gap-4" role="status" aria-live="polite">
      <span className="sr-only">Loading the platform overview…</span>
      <KpiGrid count={4}>
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[174px] min-[480px]:h-[132px]" />)}
      </KpiGrid>
      <div className={cn("grid gap-4", wide)}>
        <Skeleton className="h-[500px]" />
        <Skeleton className="h-[500px]" />
      </div>
      <div className="grid gap-4 min-[720px]:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[420px]" />)}
      </div>
      <Skeleton className="h-[320px]" />
    </div>
  );
}

/**
 * The order the screen starts in, and the places a card can go: the two sections swap places; the count cards, the activity chart
 * with the system status, and the breakdown cards each reorder inside their own row. The service attention line stays on top. The
 * customer cards are only there when the API sends them.
 */
function overviewSpec(hasBusiness: boolean): Layout {
  return {
    sections: ["platform", "breakdown"],
    lists: {
      kpis: ["kpi-organizations", "kpi-users", "kpi-scans", "kpi-findings"],
      activity: ["activity", "status"],
      breakdown: [...(hasBusiness ? ["orgs", "users"] : []), "scans", "findings", "recent"],
    },
  };
}

const LABELS: Record<string, string> = {
  platform: "Platform", breakdown: "Breakdown", "kpi-organizations": "Organizations count", "kpi-users": "Users count", "kpi-scans": "Scans count",
  "kpi-findings": "Findings count", activity: "Platform activity", status: "System status", orgs: "Organizations", users: "Users", scans: "Scans by status",
  findings: "Findings by severity", recent: "Recent users",
};
const labelOf = (id: string) => LABELS[id] ?? id;

export default function AdminOverviewPage() {
  // the span the activity chart and the "new in" figures cover: null is the default (the last 14 days, 7 against 7)
  const [picked, setPicked] = useState<PickedRange | null>(null);
  const range = picked?.range ?? null;
  const { state, reload } = useAdminData<DashboardData>(range ? `/platform/dashboard?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}` : "/platform/dashboard");
  // what the button says: the span the API answered for, else the one asked for (null for the default until the API has answered:
  // the page is built before any date is known, so it says "Last 14 days" then)
  const shown = state.status === "ready" && state.data.range ? { from: state.data.range.from, to: state.data.range.to } : range;
  // Refresh moves a "last 24 hours" on to now; a span typed in stays where it was
  const refresh = () => {
    if (picked?.preset) {
      const next = presetRange(picked.preset);
      if (next.to !== picked.range.to) { setPicked({ range: next, preset: picked.preset }); return; }
    }
    reload();
  };

  return (
    <div>
      <PageTitle
        title="Platform overview"
        lead={
          <>
            <span className="max-md:hidden">Live platform state — nothing here is sampled or estimated.</span>
            {state.status === "ready" ? <span className="tabular-nums md:hidden">Updated {formatRelative(state.data.generatedAt)}</span> : null}
          </>
        }
        actions={
          <>
            {state.status === "ready" ? <span className="text-sm tabular-nums text-zs-muted max-md:hidden">Updated {formatRelative(state.data.generatedAt)}</span> : null}
            <DateRange value={shown} custom={range !== null} onChange={setPicked} />
            <Button variant="primary" onClick={refresh} disabled={state.status === "loading"}>Refresh</Button>
          </>
        }
      />
      <Section state={state} onRetry={refresh} loading={<OverviewSkeleton />}>
        {(d) => <Overview d={d} onRefresh={refresh} windowName={picked?.preset ? presetLabel(picked.preset) : null} />}
      </Section>
    </div>
  );
}

/** One average, with a decimal only where it would otherwise round away most of what it says. */
function formatAverage(n: number): string {
  return n >= 10 ? formatCount(Math.round(n)) : n.toFixed(1);
}

type Series = "scans" | "users" | "organizations" | "workspaces" | "targets" | "findings";
const SERIES: Array<{ id: Series; label: string }> = [
  { id: "scans", label: "Scans" }, { id: "users", label: "Users" }, { id: "organizations", label: "Organizations" },
  { id: "workspaces", label: "Workspaces" }, { id: "targets", label: "Targets" }, { id: "findings", label: "Findings" },
];

/**
 * How the latest half of a series compares with the half before it (7 days against the 7 before, for 14 days), as a round
 * chip with a triangle. It is green only when a series that grows with use is up; more findings is not good news and a fall
 * is not necessarily bad, so everything else is quiet and says the direction only.
 */
function Trend({ pct, good, span }: { pct: number; good: boolean; span: string }) {
  const up = pct > 0;
  return (
    <span className={cn("inline-flex min-h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[13px] font-medium tabular-nums", up && good ? "zs-chip-up" : "bg-zs-hover text-zs-text")}>
      {pct === 0 ? null : <TriangleIcon aria-hidden="true" className={cn("size-2", !up && "rotate-180")} />}
      {Math.abs(pct)}%
      <span className="sr-only">{pct === 0 ? " no change" : up ? " up" : " down"} on the {span} before</span>
    </span>
  );
}

function Activity({ d }: { d: DashboardData }) {
  const [series, setSeries] = useState<Series>("scans");
  const days = d.series14d.days;
  // only the series this API sent, each matching the days
  const options = SERIES.filter((o) => d.series14d[o.id]?.length === days.length);
  const shown = options.some((o) => o.id === series) ? series : (options[0]?.id ?? "scans");
  const values = d.series14d[shown] ?? [];
  const name = SERIES.find((o) => o.id === shown)?.label ?? "Scans";
  const s = sparkSummary(values);
  const peakAt = values.indexOf(s.peak);
  const latest = values.length - 1;
  // the latest half against the half before it, from the same numbers the line shows
  const half = Math.floor(values.length / 2);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const recent = half > 0 ? sum(values.slice(values.length - half)) : 0;
  const before = half > 0 ? sum(values.slice(values.length - 2 * half, values.length - half)) : 0;
  const pct = before > 0 ? Math.round(((recent - before) / before) * 100) : null;
  const step = d.range?.step ?? "day";
  const units = step === "hour" ? "hours" : "days";
  const text = pointText(step);
  const span = `${half} ${units}`;
  const custom = d.range?.custom === true;
  return (
    <Card labelledBy="h-activity" className="flex flex-col">
      <CardHead
        level={3}
        id="h-activity"
        title="Platform activity"
        right={options.length > 1 ? <Segmented scroll label="Series shown" value={shown} onChange={setSeries} options={options} /> : undefined}
      />
      <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className={cn("font-normal leading-none tracking-[-0.02em] tabular-nums text-zs-text", formatCount(s.total).length > 9 ? "text-4xl" : "text-[44px]")}>{formatCount(s.total)}</span>
        {pct !== null ? <Trend pct={pct} good={shown !== "findings"} span={span} /> : null}
      </p>
      <p className="mt-2 text-[13px] tabular-nums text-zs-muted">
        {name.toLowerCase()} in {custom ? "these" : "the last"} {values.length} {units}
        {pct !== null ? <> · last {half} {units} {formatCount(recent)} against {formatCount(before)} before</> : null}
        <span className="mt-1 block text-xs text-zs-dim">{d.range ? `${rangeText(d.range)}, per ${step}.` : "Per day."}{d.range && lastPointIsPartial(d.range, step) ? ` The last point is only part of ${step === "hour" ? "an hour" : "a day"}.` : ""} Each series is drawn on its own scale.</span>
      </p>
      <div className="mt-5 flex min-h-0 flex-1 flex-col">
        <AreaChart fill height={220} values={values} days={days} label={name} unit={step} labelOf={text.label} tickOf={text.tick} />
      </div>
      <div className="mt-5">
        <StatTiles count={3} label={`${name}, ${custom ? "" : "last "}${values.length} ${units}`}>
          <StatTile label={`Peak ${step}`} value={formatCount(s.peak)} sub={s.peak > 0 && days[peakAt] ? text.label(days[peakAt]) : "—"} />
          <StatTile label="Average" value={formatAverage(s.average)} sub={`per ${step}`} />
          <StatTile label="Latest" value={formatCount(values[latest])} sub={days[latest] ? text.label(days[latest]) : "—"} />
        </StatTiles>
      </div>
    </Card>
  );
}

/** Every service and how it is: a plain list in a card, the status as a pill on the right of each row. */
/**
 * One service's state in the list. Only a service that is down is a pill (tinted, so it is the first thing seen); a healthy
 * one, or one that is not configured, is a dot and a word, so a list of seven reads as one exception, not seven badges.
 */
function StatusMark({ tone, label }: { tone: Tone; label: string }) {
  if (tone === "err") return <Pill tone="err" className="zs-pill-alert">{label}</Pill>;
  return (
    <span className="inline-flex min-h-7 items-center gap-2 whitespace-nowrap text-[13px] text-zs-muted">
      <Dot tone={tone} />
      {label}
    </span>
  );
}

function SystemStatus({ d, overall }: { d: DashboardData; overall: ReturnType<typeof overallStatus> }) {
  return (
    <Card labelledBy="h-status" className="flex flex-col">
      <CardHead level={3} id="h-status" title="System status" sub={`Checked live · ${formatRelative(d.generatedAt)}`} right={<Pill tone={overall.tone}>{overall.text}</Pill>} />
      <ul aria-label="Services" className="mt-4 grid min-[1100px]:flex-1 min-[1100px]:auto-rows-fr">
        {checkKeys(d.health.checks).map((k) => {
          const h = nodeHealth(d.health.checks, k);
          const raw = d.health.checks[k]?.detail;
          // a detail that only repeats the status word adds nothing
          const detail = raw && raw.trim().toLowerCase() !== h.label ? raw : null;
          return (
            <li key={k} className="flex items-center justify-between gap-3 border-t border-zs-line py-3 first:border-t-0 first:pt-0 min-[1100px]:py-2 min-[1100px]:first:pt-2">
              <span className="min-w-0">
                <span className="block text-sm text-zs-text">{checkName(k)}</span>
                {detail ? <span className="mt-0.5 block text-xs leading-snug text-zs-muted">{detail}</span> : null}
              </span>
              <StatusMark tone={h.tone} label={h.label} />
            </li>
          );
        })}
      </ul>
      <div className="mt-auto pt-4"><TextLink href="/admin/platform">Platform ops →</TextLink></div>
    </Card>
  );
}

function Overview({ d, onRefresh, windowName }: { d: DashboardData; onRefresh: () => void; windowName: string | null }) {
  const biz = d.business ?? null;
  const hasBiz = biz !== null;
  const spec = useMemo(() => overviewSpec(hasBiz), [hasBiz]);
  const { layout, change } = useScreenLayout("overview", spec);
  const setList = (id: string) => (next: string[]) => change({ ...layout, lists: { ...layout.lists, [id]: next } });
  // how long a "new in …" window is called: 7 days by default; a quick choice goes by its own name ("24 hours", though the span runs from
  // the top of the hour), a typed span by its length
  const windowText = windowName ?? spanText(d.range?.windowMs ?? (d.range?.windowDays ?? 7) * 24 * 60 * 60 * 1000);
  const windowFoot = (w: DashboardData["windows"]["users"]) => (
    <><span className="max-[479px]:basis-full">{formatCount(w.cur)} new in {windowText}</span><span aria-hidden="true" className="max-[479px]:hidden">·</span><span className="max-[479px]:hidden">{formatCount(w.prev)} before</span></>
  );
  const counted = (label: string, value: number, w: DashboardData["windows"]["users"], icon: typeof BuildingIcon, href: string, to: string) => ({ label, value: formatCount(value), delta: <Delta w={w} span={windowText} />, foot: windowFoot(w), icon, href, to });
  // the stat cards lead with the platform's own counts; money and subscriptions are on the Revenue screen
  const kpis = [
    counted("Organizations", d.counts.organizations, d.windows.organizations, BuildingIcon, "/admin/organizations", "the organizations"),
    counted("Users", d.counts.users, d.windows.users, UsersIcon, "/admin/users", "the users"),
    counted("Scans", d.counts.scans, d.windows.scans, PulseIcon, "#h-scan", "scans by status"),
    counted("Findings", d.counts.findings, d.windows.findings, ShieldCheckIcon, "#h-sev", "findings by severity"),
  ];
  const overall = overallStatus(d.health.status);
  const attention = needsAttention(d.health.checks);
  // the services that need attention, grouped by what is wrong with them (down first, as needsAttention orders them)
  const faults = attention.reduce<Array<{ status: string; tone: "err" | "warn"; names: string[] }>>((groups, a) => {
    const group = groups.find((g) => g.status === a.status);
    if (group) group.names.push(a.name);
    else groups.push({ status: a.status, tone: a.tone, names: [a.name] });
    return groups;
  }, []);

  const sev = sortBy(d.findingsBySeverity, (r) => r.severity, SEVERITY_ORDER);
  const sevTotal = sev.reduce((sum, r) => sum + r.count, 0);
  const critHigh = sev.filter((r) => r.severity === "CRITICAL" || r.severity === "HIGH").reduce((sum, r) => sum + r.count, 0);
  const scanRows = sortBy(Object.entries(d.scansByStatus).map(([name, n]) => ({ name, n })), (r) => r.name, SCAN_ORDER);
  const scanTotal = scanRows.reduce((sum, r) => sum + r.n, 0);
  const failed = d.scansByStatus.FAILED ?? 0;
  const share = (n: number, of: number) => (of > 0 ? (n / of) * 100 : 0);

  const findings = (
    <DonutCard
      key="sev"
      id="h-sev"
      title="Findings by severity"
      sub={sev.length > 0 ? `${formatCount(sevTotal)} findings in total` : undefined}
      label="Findings by severity"
      empty={<EmptyBlock title="No findings recorded yet" action={<Button onClick={onRefresh}>Check again</Button>} />}
      segments={sev.map((r) => ({ name: humanize(r.severity), n: r.count, color: SEVERITY_COLORS[r.severity] ?? NEUTRAL_BAR }))}
      tiles={sev.length > 0 ? (
        <StatTiles count={1} label="Findings needing action">
          <StatTile label="Critical and High" value={formatCount(critHigh)} sub={`${formatShare(critHigh, sevTotal)} of all findings`} color={SEVERITY_COLORS.CRITICAL} meter={share(critHigh, sevTotal)} />
        </StatTiles>
      ) : undefined}
    />
  );
  const scans = (
    <DonutCard
      key="scan"
      id="h-scan"
      title="Scans by status"
      sub={scanRows.length > 0 ? `${formatCount(scanTotal)} scans in total` : undefined}
      label="Scans by status"
      empty={<EmptyBlock title="No scans recorded yet" action={<Button onClick={onRefresh}>Check again</Button>} />}
      segments={scanRows.map((r) => ({ name: humanize(r.name), n: r.n, color: SCAN_COLORS[r.name] ?? NEUTRAL_BAR }))}
      tiles={scanRows.length > 0 ? (
        <StatTiles count={1} label="Scans that failed">
          <StatTile label="Failed" value={formatCount(failed)} sub={`${formatShare(failed, scanTotal)} of all scans`} color={SCAN_COLORS.FAILED} meter={share(failed, scanTotal)} />
        </StatTiles>
      ) : undefined}
    />
  );
  // Every card is drawn here and placed by the order this device keeps: hold a card and move it (SortGroup).
  // Phone: one column. From 720 px: two across for the breakdown, a table the full row.
  const recent = (
    <Card padded={false} labelledBy="h-users" className="min-w-0">
      <CardHead level={3} className="p-5 pb-4" id="h-users" title="Recent users" right={<><span className="text-sm text-zs-muted">{formatCount(d.counts.users)} total</span><TextLink href="/admin/users">See all users →</TextLink></>} />
      {d.recentUsers.length === 0 ? <div className="px-5 pb-5"><EmptyBlock title="No users yet" action={<Button onClick={onRefresh}>Check again</Button>} /></div> : (
        <TableWrap label="Recent users" minWidth={760} compact>
          <thead><tr><Th>User</Th><Th>Organization</Th><Th>Role</Th><Th>Status</Th><Th>Joined</Th><Th>Last sign-in</Th></tr></thead>
          <tbody>
            {d.recentUsers.map((u) => (
              <tr key={u.id}>
                <Td>
                  <span className="block font-medium text-zs-text"><Link href={`/admin/users?user=${encodeURIComponent(u.id)}`} className="underline-offset-4 hover:underline">{u.name}</Link>{u.isPlatformAdmin ? <Pill tone="accent" className="ml-2">Platform admin</Pill> : null}</span>
                  <span className="block text-xs text-zs-muted">{u.email}</span>
                </Td>
                <Td>{u.organization ?? "—"}</Td>
                <Td>{u.role ? humanize(u.role) : "—"}</Td>
                <Td><Pill tone={u.status === "ACTIVE" ? "ok" : "neutral"}>{humanize(u.status)}</Pill></Td>
                <Td className="whitespace-nowrap">{formatDate(u.createdAt)}</Td>
                <Td className="whitespace-nowrap">{u.lastLoginAt ? formatRelative(u.lastLoginAt) : "never"}</Td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      )}
    </Card>
  );
  const blocks: Record<string, ReactNode> = {
    activity: <Activity d={d} />,
    status: <SystemStatus d={d} overall={overall} />,
    scans,
    findings,
    recent,
    ...(biz ? { orgs: <OrganizationsCard b={biz} total={d.counts.organizations} />, users: <UsersCard b={biz} total={d.counts.users} /> } : {}),
  };
  // the activity chart and the status card share a row: the wide one takes the room, the other a fixed column on its side
  const upperGrid = layout.lists.activity[0] === "activity"
    ? "min-[1100px]:grid-cols-[minmax(0,1fr)_340px] min-[1280px]:grid-cols-[minmax(0,1fr)_380px]"
    : "min-[1100px]:grid-cols-[340px_minmax(0,1fr)] min-[1280px]:grid-cols-[380px_minmax(0,1fr)]";

  return (
    <div className="grid gap-8">
      {attention.length > 0 ? (
        <Callout tone={attention[0].tone} title={`${attention.length} ${attention.length === 1 ? "service needs" : "services need"} attention`} action={<TextLink href="/admin/platform">Open Platform ops →</TextLink>}>
          {faults.map((g, i) => (
            <span key={g.status}>{i > 0 ? " · " : ""}<span className={cn("font-medium", toneText(g.tone))}>{g.names.length}</span> {g.status}</span>
          ))}
        </Callout>
      ) : null}

      <SortGroup ids={layout.sections} onReorder={(next) => change({ ...layout, sections: next })} handle labelOf={labelOf} className="grid gap-8">
        {(section) => section === "platform" ? (
          <Group label="Platform" drag>
            <SortGroup ids={layout.lists.kpis} onReorder={setList("kpis")} labelOf={labelOf} className={kpiGridClass(4)}>
              {(id) => {
                const k = kpis.find((x) => `kpi-${x.label.toLowerCase()}` === id);
                return k ? <Kpi label={k.label} value={k.value} delta={k.delta} foot={k.foot} icon={k.icon} href={k.href} to={k.to} /> : null;
              }}
            </SortGroup>
            <SortGroup ids={layout.lists.activity} onReorder={setList("activity")} labelOf={labelOf} className={cn("grid gap-4", upperGrid)}>
              {(id) => blocks[id]}
            </SortGroup>
          </Group>
        ) : (
          <Group label="Breakdown" drag>
            <SortGroup ids={layout.lists.breakdown} onReorder={setList("breakdown")} labelOf={labelOf} className="grid gap-4 min-[720px]:grid-cols-2" itemClass={{ recent: "min-[720px]:col-span-2" }}>
              {(id) => blocks[id]}
            </SortGroup>
          </Group>
        )}
      </SortGroup>
    </div>
  );
}
