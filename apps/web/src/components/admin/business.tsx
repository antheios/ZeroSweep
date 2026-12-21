"use client";

import type { ReactNode } from "react";
import { DonutChart } from "@/components/admin/charts";
import { formatCount, formatShare, humanize } from "@/components/admin/format";
import { Card, CardHead, Pill, RoundLink, StatTile } from "@/components/admin/primitives";
import { CardList } from "@/components/admin/sortable";
import { EmptyBlock } from "@/components/admin/states";
import type { DashboardBusiness, WindowStat } from "@/components/admin/types";
import { cn } from "@/lib/utils";

/**
 * The overview's cards that split one total: a title with a round arrow to the screen behind it, the donut with its list,
 * and a row of small raised tiles for the figures that do not fit in the ring. Organizations and users are customers (rows
 * the platform holds); the page uses the same DonutCard for findings and scans. Revenue and subscriptions are on the Revenue
 * screen, not here.
 */

const NEUTRAL = "rgb(var(--zs-dim))";
const ACCENT = "rgb(var(--zs-accent))";

/**
 * The change against the prior window. The arrow shows direction and nothing more: whether up is good depends on
 * the metric (more findings is not good news), so it carries no verdict colour. Zero is "no change", not an arrow.
 */
export function Delta({ w, span = "7 days" }: { w: WindowStat; span?: string }) {
  if (w.deltaPct === null) return <Pill dot={false}>n/a<span className="sr-only"> (no baseline: nothing was recorded in the {span} before)</span></Pill>;
  if (w.deltaPct === 0) return <Pill dot={false}>0%<span className="sr-only"> (no change on the {span} before)</span></Pill>;
  const up = w.deltaPct > 0;
  return (
    <Pill dot={false}>
      <span aria-hidden="true">{up ? "↗" : "↘"}</span>
      {Math.abs(w.deltaPct)}%<span className="sr-only">{up ? " up" : " down"} on the {span} before</span>
    </Pill>
  );
}

function sortBy<T>(rows: T[], key: (r: T) => string, order: string[]): T[] {
  const rank = (r: T) => { const i = order.indexOf(key(r)); return i === -1 ? order.length : i; };
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

const MODE_LABEL: Record<string, string> = {
  SAAS: "SaaS", ENTERPRISE: "Enterprise", SELF_HOSTED: "Self-hosted", COMMUNITY: "Community", UNASSIGNED: "No subscription",
};
export const modeLabel = (m: string) => MODE_LABEL[m] ?? humanize(m);

const ORG_ORDER = ["ACTIVE", "SUSPENDED", "CANCELLATION_PENDING", "CANCELLED", "RETENTION", "DELETION_PENDING", "DELETED"];
const ORG_COLORS: Record<string, string> = {
  ACTIVE: "rgb(var(--zs-ok))", SUSPENDED: "rgb(var(--zs-warn))", CANCELLATION_PENDING: "rgb(var(--zs-warn))",
  CANCELLED: "rgb(var(--zs-muted))", RETENTION: "rgb(var(--zs-muted))", DELETION_PENDING: "rgb(var(--zs-err))", DELETED: "rgb(var(--zs-dim))",
};
const USER_ORDER = ["ACTIVE", "PENDING", "SUSPENDED", "DEACTIVATED"];
const USER_COLORS: Record<string, string> = {
  ACTIVE: "rgb(var(--zs-ok))", PENDING: "rgb(var(--zs-accent))", SUSPENDED: "rgb(var(--zs-warn))", DEACTIVATED: "rgb(var(--zs-dim))",
};

/** A part's share of its whole as a number from 0 to 100, for a field's meter. */
const share = (n: number, of: number) => (of > 0 ? (n / of) * 100 : 0);

/** One total split into its parts, as a card: the donut and its list, then `tiles` (a StatTiles row) at the card's foot. */
export function DonutCard({ id, title, sub, href, linkLabel, segments, label, empty, tiles, className }: {
  id: string; title: string; sub?: string; href?: string; linkLabel?: string; label: string; empty: ReactNode;
  segments: Array<{ name: string; n: number; color: string }>; tiles?: ReactNode; className?: string;
}) {
  const none = segments.every((x) => x.n === 0);
  return (
    <Card labelledBy={id} className={cn("zs-donut-wrap flex flex-col", className)}>
      <CardHead level={3} id={id} title={title} right={href ? <RoundLink href={href} label={linkLabel ?? `Open ${title}`} /> : undefined} />
      {/* the ring shows the total (it is hidden from screen readers), so the sentence is spoken, not shown twice */}
      {sub ? <p className="sr-only">{sub}</p> : null}
      {none ? <div className="mt-5">{empty}</div> : <div className="flex flex-1 items-center py-5"><DonutChart segments={segments} label={label} caption="Total" /></div>}
      {tiles ? <div className={none ? "mt-auto pt-5" : undefined}>{tiles}</div> : null}
    </Card>
  );
}

export function OrganizationsCard({ b, total }: { b: DashboardBusiness; total: number }) {
  const rows = sortBy(Object.entries(b.organizations.byLifecycle).map(([name, n]) => ({ name, n })), (r) => r.name, ORG_ORDER);
  const { solo, teams, demo } = b.organizations;
  return (
    <DonutCard
      id="h-orgs"
      title="Organizations"
      sub={`${formatCount(total)} in total`}
      href="/admin/organizations"
      linkLabel="Open Organizations"
      label="Organizations by state"
      empty={<EmptyBlock title="No organizations yet" />}
      segments={rows.map((r) => ({ name: humanize(r.name), n: r.n, color: ORG_COLORS[r.name] ?? NEUTRAL }))}
      tiles={
        <CardList screen="overview-organization-tiles" className="grid gap-2.5 grid-cols-3" items={[
          { id: "solo", label: "Solo", node: <StatTile label="Solo" value={formatCount(solo)} sub="1 member" /> },
          { id: "teams", label: "Teams", node: <StatTile label="Teams" value={formatCount(teams)} sub="2+ members" /> },
          { id: "demo", label: "Demo", node: <StatTile label="Demo" value={formatCount(demo)} sub="no real scans" /> },
        ]} />
      }
    />
  );
}

export function UsersCard({ b, total }: { b: DashboardBusiness; total: number }) {
  const rows = sortBy(Object.entries(b.users.byStatus).map(([name, n]) => ({ name, n })), (r) => r.name, USER_ORDER);
  const { active30d, verified, platformAdmins } = b.users;
  return (
    <DonutCard
      id="h-userstats"
      title="Users"
      sub={`${formatCount(total)} in total`}
      label="Users by account state"
      empty={<EmptyBlock title="No users yet" />}
      segments={rows.map((r) => ({ name: humanize(r.name), n: r.n, color: USER_COLORS[r.name] ?? NEUTRAL }))}
      tiles={
        <CardList screen="overview-user-tiles" className="grid gap-2.5 grid-cols-3" items={[
          { id: "signed-in", label: "Signed in", node: <StatTile label="Signed in" value={formatCount(active30d)} sub={`${formatShare(active30d, total)} · 30 days`} color={ACCENT} meter={share(active30d, total)} /> },
          { id: "verified", label: "Verified", node: <StatTile label="Verified" value={formatCount(verified)} sub={`${formatShare(verified, total)} · email`} color={ACCENT} meter={share(verified, total)} /> },
          { id: "admins", label: "Admins", node: <StatTile label="Admins" value={formatCount(platformAdmins)} sub="platform" /> },
        ]} />
      }
    />
  );
}
