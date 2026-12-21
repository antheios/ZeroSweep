"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ConfirmPanel } from "./confirm-panel";
import { formatCount, formatDate, formatRelative, humanize, shortId } from "./format";
import { AlertIcon, CheckIcon, ShieldCheckIcon, UsersIcon } from "./icons";
import {
  Button, Callout, Card, CardHead, chipClass, Field, Group, Kpi, kpiGridClass, Mono, PageTitle, Pill,
  Src, TableWrap, Td, TextInput, Th, type Tone,
} from "./primitives";
import { CardList } from "./sortable";
import { EmptyBlock, Section, Skeleton } from "./states";
import type { UserDetail, UserRow } from "./types";
import { postJson, useAction, useAdminData } from "./use-admin-data";

/**
 * Every account on this deployment, with the operator actions the API
 * offers: suspend, block, reactivate, edit and delete. Metadata only —
 * the API returns no password hashes or secrets, and neither does this
 * screen ask for them. The API enforces the guards (no self-actions, the
 * last platform admin is protected, a sole organization owner cannot be
 * deleted); this screen explains them and shows the refusal if one bites.
 */

type Filter = "ALL" | "ACTIVE" | "SUSPENDED" | "DEACTIVATED" | "PENDING" | "DELETED";

const FILTERS: Array<{ key: Filter; label: string; test: (u: UserRow) => boolean }> = [
  { key: "ALL", label: "All", test: () => true },
  { key: "ACTIVE", label: "Active", test: (u) => u.status === "ACTIVE" && !u.deletedAt },
  { key: "SUSPENDED", label: "Suspended", test: (u) => u.status === "SUSPENDED" && !u.deletedAt },
  { key: "DEACTIVATED", label: "Blocked", test: (u) => u.status === "DEACTIVATED" && !u.deletedAt },
  { key: "PENDING", label: "Pending", test: (u) => u.status === "PENDING" && !u.deletedAt },
  { key: "DELETED", label: "Deleted", test: (u) => Boolean(u.deletedAt) },
];

/** The API lists at most this many users (listUsers → take: 200). */
const LIST_CAP = 200;

function statusTone(u: UserRow): Tone {
  if (u.deletedAt) return "neutral";
  if (u.status === "ACTIVE") return "ok";
  if (u.status === "SUSPENDED") return "warn";
  if (u.status === "DEACTIVATED") return "err";
  return "info";
}

function statusLabel(u: UserRow): string {
  if (u.deletedAt) return "Deleted";
  if (u.status === "DEACTIVATED") return "Blocked";
  return humanize(u.status);
}

export function UsersScreen() {
  const list = useAdminData<{ items: UserRow[]; total: number }>("/platform/users");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const items = list.state.status === "ready" ? list.state.data.items : null;

  const stats = useMemo(() => {
    const all = items ?? [];
    const live = all.filter((u) => !u.deletedAt);
    return {
      total: live.length,
      active: live.filter((u) => u.status === "ACTIVE").length,
      suspended: live.filter((u) => u.status === "SUSPENDED").length,
      blocked: live.filter((u) => u.status === "DEACTIVATED").length,
      admins: live.filter((u) => u.isPlatformAdmin).length,
    };
  }, [items]);
  const dash = "—";
  const detailRef = useRef<HTMLDivElement>(null);
  const showDetail = useCallback(() => {
    const phone = window.innerWidth < 1024;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    detailRef.current?.scrollIntoView({ block: phone ? "start" : "nearest", behavior: reduce ? "auto" : "smooth" });
  }, []);
  useEffect(() => { if (selected) showDetail(); }, [selected, showDetail]);
  // Arriving from Overview's Recent users (?user=<id>) opens that account.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("user");
    if (id) setSelected(id);
  }, []);

  return (
    <div>
      <PageTitle
        title="Users"
        lead="Every account on this deployment."
        more="Every account on this deployment. Select a user to see their details and to suspend, block, reactivate, edit or delete the account. Every action is audited."
        actions={<Button variant="primary" onClick={list.reload} disabled={list.state.status === "loading"}>Refresh</Button>}
      />
      <CardList handle screen="users-sections" className="grid gap-8" items={[
        { id: "at-a-glance", label: "At a glance", node: (
        <Group label="At a glance" drag>
        <CardList screen="users-kpis" className={kpiGridClass(4)} items={[
          { id: "users", label: "Users", node: <Kpi icon={UsersIcon} href="#user-directory" to="the user list" label="Users" value={items ? formatCount(stats.total) : dash}
            foot={items && items.length >= LIST_CAP ? <span>The {LIST_CAP} most recent</span> : null} /> },
          { id: "active", label: "Active", node: <Kpi icon={CheckIcon} label="Active" value={items ? formatCount(stats.active) : dash} /> },
          { id: "suspended-or-blocked", label: "Suspended or blocked", node: <Kpi icon={AlertIcon} label="Suspended or blocked" value={items ? formatCount(stats.suspended + stats.blocked) : dash}
            foot={items ? <span>{stats.suspended} suspended · {stats.blocked} blocked</span> : null} /> },
          { id: "platform-admins", label: "Platform admins", node: <Kpi icon={ShieldCheckIcon} label="Platform admins" value={items ? formatCount(stats.admins) : dash}
            foot={items ? <span>Full control of this admin plane</span> : null} /> },
        ]} />
        </Group>
        ) },
        { id: "directory", label: "Directory", node: (
        <Group label="Directory" drag>
        <div id="user-directory" className="scroll-mt-4">
        <CardList screen="users-directory" className="flex flex-wrap items-start gap-4" items={[
          { id: "user-list", label: "Users", itemClass: "flex-[3_1_560px] max-w-full", node: (
          <Card padded={false} labelledBy="h-users" className="max-w-full">
            <CardHead
              level={3}
              className="p-5 pb-4"
              id="h-users"
              title="Users"
              sub={selected ? undefined : "Select a row to see the account and the actions available."}
            />
            <div className="flex flex-wrap items-center gap-3 px-5 pb-4">
              <div role="group" aria-label="Filter users by status" className="flex flex-wrap gap-2">
                {FILTERS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filter === f.key}
                    onClick={() => setFilter(f.key)}
                    className={chipClass(filter === f.key)}
                  >
                    {f.label}
                    {items ? <span className="tabular-nums text-zs-dim">{items.filter(f.test).length}</span> : null}
                  </button>
                ))}
              </div>
              <div className="min-w-[200px] flex-1">
                <label className="sr-only" htmlFor="user-search">Search users by name or email</label>
                <TextInput
                  id="user-search"
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name or email"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>
            </div>
            <Section state={list.state} bare inset onRetry={list.reload} loading={<Skeleton className="h-[320px]" />}>
              {({ items: rows }) => {
                const needle = query.trim().toLowerCase();
                const test = FILTERS.find((f) => f.key === filter)?.test ?? (() => true);
                const shown = rows.filter(
                  (u) => test(u) && (!needle || u.name.toLowerCase().includes(needle) || u.email.toLowerCase().includes(needle)),
                );
                if (rows.length === 0) {
                  return <div className="px-5 pb-5"><EmptyBlock title="No users yet" action={<Button onClick={list.reload}>Check again</Button>}>Accounts appear here as people sign up on this deployment.</EmptyBlock></div>;
                }
                if (shown.length === 0) {
                  return <div className="px-5 pb-5"><EmptyBlock title="No user matches" action={<Button onClick={() => { setQuery(""); setFilter("ALL"); }}>Clear search and filter</Button>}>Nothing in the list fits the search and filter together.</EmptyBlock></div>;
                }
                return (
                  <TableWrap label="Users" minWidth={selected ? 480 : 640}>
                    <thead><tr><Th>User</Th><Th>Status</Th><Th>Organization</Th>{selected ? null : <Th>Joined</Th>}</tr></thead>
                    <tbody>
                      {shown.map((u) => {
                        const open = selected === u.id;
                        const org = u.organizations[0];
                        return (
                          <tr key={u.id} className={open ? "bg-zs-hover" : undefined}>
                            <Td>
                              <button
                                type="button"
                                aria-pressed={open}
                                onClick={() => setSelected(open ? null : u.id)}
                                className="block min-h-10 w-full text-left [@media(pointer:coarse)]:min-h-11"
                              >
                                <span className="line-clamp-2 font-medium text-zs-text" title={u.name}>{u.name}</span>
                                <Mono className="text-zs-dim">{u.email}</Mono>
                              </button>
                            </Td>
                            <Td>
                              <span className="flex flex-wrap gap-2">
                                <Pill tone={statusTone(u)} dot>{statusLabel(u)}</Pill>
                                {u.isPlatformAdmin ? <Pill tone="accent">Platform admin</Pill> : null}
                              </span>
                            </Td>
                            <Td>
                              {org ? (
                                <>
                                  <span className="block text-zs-text">{org.name ?? "—"}</span>
                                  <span className="block text-xs text-zs-dim">
                                    {humanize(org.role)}
                                    {u.organizations.length > 1 ? ` · +${u.organizations.length - 1} more` : ""}
                                  </span>
                                </>
                              ) : "No organization"}
                            </Td>
                            {selected ? null : <Td className="whitespace-nowrap">{formatDate(u.createdAt)}</Td>}
                          </tr>
                        );
                      })}
                    </tbody>
                  </TableWrap>
                );
              }}
            </Section>
          </Card>
          ) },
          ...(selected ? [{ id: "user-detail", label: "User details", itemClass: "flex-[2_1_360px] max-w-full", node: (
            <div ref={detailRef} className="scroll-mt-4 max-w-full">
            <UserDetailCard
              key={selected}
              id={selected}
              onLoaded={showDetail}
              onClose={() => setSelected(null)}
              onChanged={list.reload}
              onDeleted={() => { setSelected(null); list.reload(); }}
            />
            </div>
          ) }] : []),
        ]} />
        </div>
        </Group>
        ) },
      ]} />
    </div>
  );
}

// ---------------------------------------------------------------------------

type Pending = "suspend" | "block" | "reactivate" | "edit" | "delete" | null;

function UserDetailCard({
  id, onClose, onLoaded, onChanged, onDeleted,
}: {
  id: string; onClose: () => void; onLoaded: () => void; onChanged: () => void; onDeleted: () => void;
}) {
  const detail = useAdminData<UserDetail>(`/platform/users/${encodeURIComponent(id)}`);
  const loaded = useRef(false);
  const isReady = detail.state.status === "ready";
  useEffect(() => { if (isReady && !loaded.current) { loaded.current = true; onLoaded(); } }, [isReady, onLoaded]);
  return (
    <Card labelledBy="h-user" className="max-w-full">
      <Section state={detail.state} bare onRetry={detail.reload} loading={<Skeleton className="h-[420px]" />}>
        {(u) => (
          <DetailBody
            u={u}
            onClose={onClose}
            reload={() => { detail.reload(); onChanged(); }}
            onDeleted={onDeleted}
          />
        )}
      </Section>
    </Card>
  );
}

function DetailBody({
  u, onClose, reload, onDeleted,
}: {
  u: UserDetail; onClose: () => void; reload: () => void; onDeleted: () => void;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const action = useAction();
  const deleted = Boolean(u.deletedAt);
  const base = `/platform/users/${encodeURIComponent(u.id)}`;

  async function run(path: string, body: unknown, success: string, after?: () => void) {
    const ok = await action.run(() => postJson(path, body), success);
    if (ok) { setPending(null); (after ?? reload)(); }
  }

  return (
    <>
      <CardHead
        id="h-user"
        title={u.name}
        sub={<><Mono>{u.email}</Mono> · id <Mono title={u.id}>{shortId(u.id)}…</Mono></>}
        right={<Button variant="ghost" onClick={onClose}>Close</Button>}
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Pill tone={statusTone(u)} dot>{statusLabel(u)}</Pill>
        {u.isPlatformAdmin ? <Pill tone="accent">Platform admin</Pill> : null}
        {u.emailVerified ? <Pill tone="ok">Email verified</Pill> : <Pill>Email not verified</Pill>}
      </div>

      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-sm">
        <dt className="text-zs-dim">Joined</dt>
        <dd className="text-right text-zs-text"><Mono>{formatDate(u.createdAt)}</Mono></dd>
        <dt className="text-zs-dim">Last sign-in</dt>
        <dd className="text-right text-zs-text">{u.lastLoginAt ? formatRelative(u.lastLoginAt) : "never"}</dd>
        <dt className="text-zs-dim">Live sessions</dt>
        <dd className="text-right tabular-nums text-zs-text">{formatCount(u.activeSessions)}</dd>
        <dt className="text-zs-dim">Terms accepted</dt>
        <dd className="text-right text-zs-text">
          {u.termsAcceptedAt ? <Mono>{`${formatDate(u.termsAcceptedAt)}${u.termsVersion ? ` · ${u.termsVersion}` : ""}`}</Mono> : "not recorded"}
        </dd>
        {deleted ? (
          <>
            <dt className="text-zs-dim">Deleted</dt>
            <dd className="text-right text-zs-text"><Mono>{formatDate(u.deletedAt)}</Mono></dd>
          </>
        ) : null}
      </dl>

      <div className="mt-5 border-t border-zs-line2 pt-4">
        <h3 className="text-sm font-medium text-zs-text text-balance">Organizations</h3>
        {u.organizations.length === 0 ? (
          <p className="mt-2 text-sm text-zs-dim">Not a member of any organization.</p>
        ) : (
          <ul className="mt-3 grid gap-2">
            {u.organizations.map((org) => (
              <li key={org.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zs-line2 px-3 py-2 text-sm">
                <span className="font-medium text-zs-text">{org.name ?? "—"}</span>
                <span className="flex gap-2">
                  <Pill>{humanize(org.role)}</Pill>
                  {org.status !== "ACTIVE" ? <Pill tone="warn">{humanize(org.status)}</Pill> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-5 border-t border-zs-line2 pt-4">
        <h3 className="text-sm font-medium text-zs-text text-balance">Operator actions</h3>
        <p className="mt-1 text-xs text-zs-dim">
          Platform administrators only. Every action is audited. You cannot suspend, block, delete or
          demote your own account, and the last platform admin is protected.
        </p>
        {action.notice ? <Callout tone="ok" className="mt-3">{action.notice}</Callout> : null}
        {action.error && pending === null ? <Callout tone="err" className="mt-3">{action.error}</Callout> : null}
        {deleted ? (
          <p className="mt-3 text-xs leading-relaxed text-zs-dim">
            This account is deleted. Its name and email were anonymized; the audit trail keeps the record.
          </p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <Button aria-expanded={pending === "edit"} disabled={action.busy} onClick={() => { action.clear(); setPending("edit"); }}>Edit…</Button>
            {u.status === "ACTIVE" || u.status === "PENDING" ? (
              <Button aria-expanded={pending === "suspend"} disabled={action.busy} onClick={() => { action.clear(); setPending("suspend"); }}>Suspend…</Button>
            ) : null}
            {u.status !== "DEACTIVATED" ? (
              <Button aria-expanded={pending === "block"} disabled={action.busy} onClick={() => { action.clear(); setPending("block"); }}>Block…</Button>
            ) : null}
            {u.status === "SUSPENDED" || u.status === "DEACTIVATED" ? (
              <Button aria-expanded={pending === "reactivate"} disabled={action.busy} onClick={() => { action.clear(); setPending("reactivate"); }}>Reactivate…</Button>
            ) : null}
            <Button variant="danger" aria-expanded={pending === "delete"} disabled={action.busy} onClick={() => { action.clear(); setPending("delete"); }}>Delete…</Button>
          </div>
        )}

        {pending === "suspend" ? (
          <div className="zs-enter mt-3">
            <ConfirmPanel
              key="suspend"
              title={`Suspend ${u.name}?`}
              confirmLabel="Suspend user"
              busy={action.busy}
              error={action.error}
              onConfirm={() => run(`${base}/suspend`, {}, `${u.name} suspended. Audited as USER_SUSPENDED.`)}
              onCancel={() => { action.clear(); setPending(null); }}
            >
              <p>They are signed out everywhere at once and cannot sign in again until reactivated. Their organizations and data stay untouched.</p>
              <p className="mt-2 text-xs text-zs-dim">Audited as <Src>USER_SUSPENDED</Src>.</p>
            </ConfirmPanel>
          </div>
        ) : null}
        {pending === "block" ? (
          <div className="zs-enter mt-3">
            <ConfirmPanel
              key="block"
              title={`Block ${u.name}?`}
              confirmLabel="Block user"
              busy={action.busy}
              error={action.error}
              onConfirm={() => run(`${base}/block`, {}, `${u.name} blocked. Audited as USER_BLOCKED.`)}
              onCancel={() => { action.clear(); setPending(null); }}
            >
              <p>The stronger stop: signed out everywhere at once, and the account stays deactivated until you reactivate it. Their organizations and data stay untouched.</p>
              <p className="mt-2 text-xs text-zs-dim">Audited as <Src>USER_BLOCKED</Src>.</p>
            </ConfirmPanel>
          </div>
        ) : null}
        {pending === "reactivate" ? (
          <div className="zs-enter mt-3">
            <ConfirmPanel
              key="reactivate"
              title={`Reactivate ${u.name}?`}
              variant="primary"
              confirmLabel="Reactivate user"
              busy={action.busy}
              error={action.error}
              onConfirm={() => run(`${base}/reactivate`, {}, `${u.name} reactivated. Audited as USER_REACTIVATED.`)}
              onCancel={() => { action.clear(); setPending(null); }}
            >
              <p>They can sign in again with their existing password.</p>
              <p className="mt-2 text-xs text-zs-dim">Audited as <Src>USER_REACTIVATED</Src>.</p>
            </ConfirmPanel>
          </div>
        ) : null}
        {pending === "edit" ? (
          <div className="zs-enter mt-3">
            <EditPanel
              key="edit"
              u={u}
              busy={action.busy}
              error={action.error}
              onSave={(body) => run(`${base}/update`, body, `${u.name} updated. Audited as USER_UPDATED.`)}
              onCancel={() => { action.clear(); setPending(null); }}
            />
          </div>
        ) : null}
        {pending === "delete" ? (
          <div className="zs-enter mt-3">
            <ConfirmPanel
              key="delete"
              title={`Delete ${u.name}?`}
              confirmLabel="Delete user permanently"
              requireText={u.email}
              busy={action.busy}
              error={action.error}
              onConfirm={() => run(`${base}/delete`, {}, `${u.name} deleted. Audited as USER_DELETED.`, onDeleted)}
              onCancel={() => { action.clear(); setPending(null); }}
            >
              <p>
                The account is anonymized for good: name and email are wiped, the password is randomized,
                every session and organization membership is revoked. This cannot be undone. A user who is
                the only owner of an organization cannot be deleted until ownership moves.
              </p>
              <p className="mt-2 text-xs text-zs-dim">Audited as <Src>USER_DELETED</Src>, with the old name and email kept in the audit record.</p>
            </ConfirmPanel>
          </div>
        ) : null}
      </div>
    </>
  );
}

function EditPanel({
  u, busy, error, onSave, onCancel,
}: {
  u: UserDetail;
  busy: boolean;
  error: string | null;
  onSave: (body: { name: string; email: string; isPlatformAdmin: boolean }) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(u.name);
  const [email, setEmail] = useState(u.email);
  const [admin, setAdmin] = useState(u.isPlatformAdmin);
  const dirty = name.trim() !== u.name || email.trim().toLowerCase() !== u.email.toLowerCase() || admin !== u.isPlatformAdmin;
  const valid = name.trim().length > 0 && /.+@.+\..+/.test(email.trim());

  return (
    <form
      aria-label={`Edit ${u.name}`}
      className="grid gap-3 rounded-lg border border-zs-ctl bg-zs-inset p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && valid && !busy) onSave({ name: name.trim(), email: email.trim(), isPlatformAdmin: admin });
      }}
    >
      <p className="text-sm font-medium text-zs-text">Edit {u.name}</p>
      <Field label="Name">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="off" />
      </Field>
      <Field label="Email" hint="A changed email starts unverified and signs the user out everywhere.">
        <TextInput value={email} onChange={(e) => setEmail(e.target.value)} type="email" maxLength={254} autoComplete="off" spellCheck={false} />
      </Field>
      <label className="flex min-h-11 items-center gap-3 text-sm text-zs-text">
        <input
          type="checkbox"
          checked={admin}
          onChange={(e) => setAdmin(e.target.checked)}
          className="size-5 flex-none accent-[rgb(var(--zs-accent))]"
        />
        <span>
          Platform admin
          <span className="block text-xs text-zs-dim">Full control of this admin plane, including other users.</span>
        </span>
      </label>
      {error ? <Callout tone="err">{error}</Callout> : null}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" busy={busy} disabled={!dirty || !valid}>Save changes</Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>Cancel</Button>
      </div>
      <p className="text-xs text-zs-dim">Audited as <Src>USER_UPDATED</Src>.</p>
    </form>
  );
}
