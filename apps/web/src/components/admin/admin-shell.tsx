"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ChangeEvent, type FocusEvent as ReactFocusEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import {
  ArrowLeftIcon, BuildingIcon, CloseIcon, CoinIcon, DatabaseIcon, GridIcon, LayersIcon, LogoutIcon, MenuIcon, MoonIcon, PulseIcon, SearchIcon, ShieldCheckIcon, SidebarIcon, SunIcon, TicketIcon, UsersIcon,
  type IconProps,
} from "./icons";
import { useAdminData, type LoadState } from "./use-admin-data";

/**
 * The admin plane's own frame: from 1024 px a slim rail of icons floating at the left (each one shows its name when
 * pointed at or focused; on a touch screen, where nothing is pointed at, the names sit under the icons), below that a top bar with a menu. Nothing in the frame is pinned: the rail and the bar scroll away with the page. It
 * replaces the console's chrome on /admin (components/Shell.tsx steps aside there), so the plane has one menu, not two.
 *
 * Nine screens in three groups (Operations, Revenue, Support); Organizations and Plans & licenses sit under Revenue.
 * Queues and Workers share one screen (two tabs); the old /admin/platform/workers URL keeps working and opens on the Workers tab, so it lights the same menu item.
 *
 * The rail opens and closes: the button under the logo swaps the icon-only rail for a wider sidebar with every name beside its icon
 * (the choice is kept in this browser). A switch in the rail, and in the top bar on a phone, picks Dark or Light for the plane; until it
 * is used the plane follows the device's theme (also kept in this browser).
 *
 * The menu is a plain list of links (a disclosure, not a dialog): it opens under the top bar in place of the page, closes on Escape (focus
 * returns to the button), on choosing a screen and when the window grows past the breakpoint.
 *
 * "Jump to a screen" is a search over those nine screens (their names, their group and the words their cards use), in
 * the top row of a wide screen and at the top of the phone menu. It finds nothing but screens: no data is searched.
 */
/** `words` are the other names a screen answers to in the search, taken from what its cards and tabs say. */
type Screen = { href: string; label: string; words: string; icon: (props: IconProps) => JSX.Element; match: (path: string) => boolean };

const GROUPS: Array<{ label: string; screens: Screen[] }> = [
  {
    label: "Operations",
    screens: [
      { href: "/admin", label: "Overview", words: "dashboard home scans findings severity activity users", icon: GridIcon, match: (p) => p === "/admin" },
      { href: "/admin/users", label: "Users", words: "users accounts people suspend block reactivate delete edit platform admin members", icon: UsersIcon, match: (p) => p.startsWith("/admin/users") },
      { href: "/admin/platform", label: "Platform ops", words: "platform status release deployment production configuration operator actions maintenance slo health storage", icon: PulseIcon, match: (p) => p === "/admin/platform" },
      { href: "/admin/platform/queues", label: "Queues & workers", words: "queues workers jobs failed retry backlog heartbeat", icon: LayersIcon, match: (p) => p.startsWith("/admin/platform/queues") || p.startsWith("/admin/platform/workers") },
      { href: "/admin/platform/backups", label: "Backups", words: "backup restore recovery database dump", icon: DatabaseIcon, match: (p) => p.startsWith("/admin/platform/backups") },
    ],
  },
  {
    label: "Revenue",
    screens: [
      { href: "/admin/revenue", label: "Revenue overview", words: "revenue money invoices paid outstanding subscriptions mrr income billing monthly plan types organizations currency business", icon: CoinIcon, match: (p) => p.startsWith("/admin/revenue") },
      { href: "/admin/organizations", label: "Organizations", words: "customers tenants companies lifecycle suspend legal hold users", icon: BuildingIcon, match: (p) => p.startsWith("/admin/organizations") },
      { href: "/admin/product", label: "Plans & licenses", words: "plans licenses subscriptions trials billing usage quotas features entitlements", icon: TicketIcon, match: (p) => p.startsWith("/admin/product") },
    ],
  },
  {
    label: "Support",
    screens: [
      { href: "/admin/support", label: "Support & audit", words: "support sessions audit access approval window customers", icon: ShieldCheckIcon, match: (p) => p.startsWith("/admin/support") },
    ],
  },
];

/** A row of the phone menu. The screen you are on is the white pill, as the rail's lit tile is on a wide screen. */
const ITEM = "zs-navlink flex min-h-11 items-center gap-3 rounded-lg px-4 text-sm transition-colors duration-150 ease-out motion-reduce:transition-none";
const ITEM_ON = "bg-zs-text font-medium text-zs-on-accent shadow-sm";
const ITEM_OFF = "text-zs-muted hover:bg-zs-inset hover:text-zs-text";

/** A tile of the rail: 44 px square, round-cornered; the current screen is lit white (black in light mode). */
const TILE = "zs-navlink group relative flex size-11 flex-none items-center justify-center rounded-lg transition-colors duration-150 ease-out motion-reduce:transition-none";
const TILE_ON = "bg-zs-text text-zs-on-accent shadow-sm";
const TILE_OFF = "text-zs-dim hover:bg-zs-inset hover:text-zs-text";

/**
 * The name of a rail tile, shown beside it while it is pointed at or has keyboard focus. It repeats the tile's
 * accessible name (the visually hidden label), so it is hidden from assistive tech.
 */
function Tip({ children }: { children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className="zs-tip pointer-events-none absolute left-full top-1/2 z-40 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg border border-zs-line bg-zs-inset px-3 py-1.5 text-xs font-medium text-zs-text opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
    >
      {children}
    </span>
  );
}

/** A row of the open rail: the same 44 px height as a tile, with the name beside the icon. */
const ROW = "zs-navlink group relative flex h-11 w-full flex-none items-center gap-3 rounded-lg px-3.5 text-sm transition-colors duration-150 ease-out motion-reduce:transition-none";

/** What a rail link or button holds: the icon and its name (beside it in the open rail; a hidden label plus a tooltip in the icon rail). */
function RailFace({ label, Icon, open }: { label: string; Icon: (props: IconProps) => JSX.Element; open: boolean }) {
  return open ? (
    <>
      <Icon className="size-5 flex-none" />
      <span className="min-w-0 flex-1 truncate whitespace-nowrap text-left">{label}</span>
    </>
  ) : (
    <>
      <Icon className="size-5" />
      <span className="sr-only zs-rail-label">{label}</span>
      <Tip>{label}</Tip>
    </>
  );
}

function Rail({ path, open, onToggle, light, onTheme, onLogout }: { path: string; open: boolean; onToggle: () => void; light: boolean; onTheme: () => void; onLogout: () => void }) {
  const face = (on: boolean) => cn(open ? ROW : TILE, on ? TILE_ON : TILE_OFF);
  return (
    <aside
      data-open={open ? "" : undefined}
      className={cn(
        "zs-card zs-rail relative z-30 flex flex-col rounded-xl border border-zs-line bg-zs-panel py-4 transition-[width] duration-200 ease-out motion-reduce:transition-none",
        open ? "w-[244px] overflow-hidden px-3" : "w-[76px] items-center",
      )}
    >
      <div className={cn("flex", open ? "items-center gap-3 px-1.5" : "flex-col items-center gap-3")}>
        <img src="/zerosweep-logo.png" alt="" width={36} height={36} className="h-9 w-9 shrink-0 rounded-lg object-cover" />
        {open ? (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-sm font-medium text-zs-text">ZeroSweep</span>
            <span className="block truncate text-xs text-zs-dim">Admin</span>
          </span>
        ) : null}
        <button type="button" onClick={onToggle} aria-label={open ? "Collapse sidebar" : "Expand sidebar"} className={cn(TILE, TILE_OFF, open && "size-10")}>
          <SidebarIcon className="size-5" />
          {open ? null : <Tip>Expand sidebar</Tip>}
        </button>
      </div>
      <nav aria-label="Admin sections" className={cn("flex flex-col", open ? "mt-5 gap-4" : "mt-4 items-center gap-3")}>
        {GROUPS.map((group, i) => (
          <div key={group.label} className={cn("flex flex-col", open ? "gap-1" : "items-center gap-3")}>
            {open ? <p className="px-3.5 text-xs font-medium text-zs-dim">{group.label}</p> : i > 0 ? <span aria-hidden="true" className="h-px w-6 bg-zs-line" /> : null}
            <ul aria-label={group.label} className="grid gap-1.5">
              {group.screens.map((s) => {
                const on = s.match(path);
                return (
                  <li key={s.href}>
                    <Link href={s.href} aria-current={on ? "page" : undefined} className={face(on)}>
                      <RailFace label={s.label} Icon={s.icon} open={open} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <span aria-hidden="true" className={cn("mt-3 h-px bg-zs-line", !open && "w-6 self-center")} />
      <div className="mt-3 grid gap-1.5">
        <button type="button" onClick={onTheme} className={face(false)}>
          <RailFace label={light ? "Use dark theme" : "Use light theme"} Icon={light ? MoonIcon : SunIcon} open={open} />
        </button>
        <Link href="/" className={face(false)}>
          <RailFace label="Back to console" Icon={ArrowLeftIcon} open={open} />
        </Link>
        <button type="button" onClick={onLogout} className={face(false)}>
          <RailFace label="Sign out" Icon={LogoutIcon} open={open} />
        </button>
      </div>
    </aside>
  );
}

/** The phone menu's list: every screen with its icon and name, in its two groups. */
function Sections({ path }: { path: string }) {
  return (
    <nav aria-label="Admin sections" className="grid gap-5">
      {GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-4 pb-1.5 text-xs font-medium text-zs-dim">{group.label}</p>
          <ul aria-label={group.label} className="grid gap-1">
            {group.screens.map((s) => {
              const active = s.match(path);
              const Icon = s.icon;
              return (
                <li key={s.href}>
                  <Link href={s.href} aria-current={active ? "page" : undefined} className={cn(ITEM, active ? ITEM_ON : ITEM_OFF)}>
                    <Icon className={cn("size-[18px] flex-none", !active && "text-zs-dim")} />
                    {s.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

type Hit = { group: string; screen: Screen };
const ALL: Hit[] = GROUPS.flatMap((g) => g.screens.map((screen) => ({ group: g.label, screen })));

/** The screens that answer to every word typed (any part of a name, its group or its other words), name matches first. */
function find(query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ALL;
  const ranked: Array<{ hit: Hit; rank: number }> = [];
  for (const hit of ALL) {
    const name = hit.screen.label.toLowerCase();
    const hay = `${name} ${hit.group.toLowerCase()} ${hit.screen.words}`;
    if (!words.every((w) => hay.includes(w))) continue;
    ranked.push({ hit, rank: words.every((w) => name.startsWith(w) || name.includes(` ${w}`)) ? 0 : words.every((w) => name.includes(w)) ? 1 : 2 });
  }
  return ranked.sort((a, b) => a.rank - b.rank).map((r) => r.hit);
}

/**
 * Jump to a screen: a round search field with a list of matching screens under it (the combobox pattern: the field keeps
 * focus, arrow keys move through the list, Enter opens the highlighted screen, Escape closes the list and then clears
 * the field). On a wide screen the list opens as soon as the field is focused, so it doubles as a named index of the
 * icon rail; in the phone menu, where the screens are already listed, it opens once something is typed and its results
 * take the place of that list.
 */
function ScreenSearch({ variant, onOpenChange }: { variant: "bar" | "menu"; onOpenChange?: (open: boolean) => void }) {
  const router = useRouter();
  const id = useId();
  const listId = `${id}-list`;
  const box = useRef<HTMLDivElement | null>(null);
  const field = useRef<HTMLInputElement | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = find(q);
  const optionId = (i: number) => `${id}-opt-${i}`;

  // the phone menu hides its own list of screens while the results are showing, and shows it again afterwards
  useEffect(() => { onOpenChange?.(open); }, [open, onOpenChange]);
  useEffect(() => () => onOpenChange?.(false), [onOpenChange]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    setActive(0);
    field.current?.blur();
    router.push(href);
  };

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    setQ(e.target.value);
    setActive(0);
    setOpen(variant === "bar" || e.target.value.trim() !== "");
  };

  const onKeyDown = (e: ReactKeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) { setOpen(true); return; }
      if (hits.length > 0) setActive((i) => (i + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length);
    } else if (e.key === "Enter") {
      const hit = open ? hits[active] : undefined;
      if (hit) { e.preventDefault(); go(hit.screen.href); }
    } else if (e.key === "Escape") {
      if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); }
      else if (q) { e.preventDefault(); e.stopPropagation(); setQ(""); }
    }
  };

  const onBlur = (e: ReactFocusEvent<HTMLDivElement>) => {
    if (!box.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
  };

  return (
    <div ref={box} onBlur={onBlur} className="relative w-full">
      <div className="relative">
        <SearchIcon aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 z-10 size-[18px] -translate-y-1/2 text-zs-dim" />
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-label="Jump to a screen"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-autocomplete="list"
          aria-activedescendant={open && hits[active] ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder="Jump to a screen"
          value={q}
          onChange={onChange}
          onKeyDown={onKeyDown}
          onFocus={() => { if (variant === "bar") setOpen(true); }}
          className="h-11 w-full rounded-full border border-zs-ctl bg-zs-panel zs-glass-fill pl-11 pr-4 text-sm text-zs-text shadow-sm placeholder:text-zs-dim focus:border-zs-accent-t [@media(pointer:coarse)]:text-base"
        />
      </div>
      <p role="status" className="sr-only">{open ? (hits.length > 0 ? `${hits.length} ${hits.length === 1 ? "screen" : "screens"}` : "No screen matches") : ""}</p>
      {open ? (
        <div className={cn("zs-glass-pop mt-2 overflow-y-auto rounded-xl border border-zs-line bg-zs-inset p-1.5 shadow-lg", variant === "bar" && "absolute inset-x-0 top-full z-40 max-h-96")}>
          {hits.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Screens" className="grid gap-0.5">
              {hits.map((h, i) => {
                const Icon = h.screen.icon;
                return (
                  <li
                    key={h.screen.href}
                    id={optionId(i)}
                    role="option"
                    aria-selected={i === active}
                    onMouseDown={(e) => e.preventDefault()}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(h.screen.href)}
                    className={cn("flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-3 text-sm", i === active ? "bg-zs-hover text-zs-text" : "text-zs-muted")}
                  >
                    <Icon className="size-[18px] flex-none text-zs-dim" />
                    <span className="min-w-0 flex-1 truncate">{h.screen.label}</span>
                    <span className="flex-none text-xs text-zs-dim">{h.group}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p id={listId} className="px-3 py-3 text-sm text-zs-muted">No screen matches “{q.trim()}”. Try a word from the screen, such as backup, billing or queue.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

type Me = LoadState<{ name?: string; email?: string }>;

/** Who is signed in, from /auth/me (loaded once by the shell): the name, the email and initials for the round avatar. */
function whoIs(me: Me) {
  const who = me.status === "ready" ? me.data : null;
  const name = who?.name || who?.email || (me.status === "loading" ? "Loading…" : "Signed in");
  const email = who?.name ? who.email : undefined;
  const initials = who ? (who.name || who.email || "").split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join("").toUpperCase() : "";
  return { name, email, initials };
}

function Avatar({ initials }: { initials: string }) {
  return <span aria-hidden="true" className="flex size-9 flex-none items-center justify-center rounded-full bg-zs-inset text-xs font-semibold text-zs-text">{initials || "·"}</span>;
}

/** The signed-in account as a round-ended pill at the top right of a wide screen. */
function AccountPill({ me }: { me: Me }) {
  const { name, email, initials } = whoIs(me);
  return (
    <div className="flex min-w-0 max-w-[280px] items-center gap-3 rounded-full border border-zs-line bg-zs-panel zs-glass py-1.5 pl-1.5 pr-5">
      <Avatar initials={initials} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium leading-tight text-zs-text" title={name}>{name}</span>
        {email ? <span className="mt-0.5 block truncate text-xs leading-tight text-zs-dim" title={email}>{email}</span> : null}
      </span>
    </div>
  );
}

/** In the phone menu: the way back to the console, and the account with its sign-out button. */
function Account({ me, onLogout, light, onTheme }: { me: Me; onLogout: () => void; light: boolean; onTheme: () => void }) {
  const { name, email, initials } = whoIs(me);
  return (
    <div className="grid gap-2 border-t border-zs-line p-3">
      <button type="button" onClick={onTheme} className={cn(ITEM, ITEM_OFF, "w-full text-left")}>
        {light ? <MoonIcon className="size-[18px] flex-none text-zs-dim" /> : <SunIcon className="size-[18px] flex-none text-zs-dim" />}
        {light ? "Use dark theme" : "Use light theme"}
      </button>
      <Link href="/" className={cn(ITEM, ITEM_OFF)}>
        <ArrowLeftIcon className="size-[18px] flex-none text-zs-dim" />
        Back to console
      </Link>
      <div className="flex items-center gap-2 rounded-lg border border-zs-line bg-zs-panel zs-glass p-2">
        <Avatar initials={initials} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium leading-tight text-zs-text" title={name}>{name}</span>
          {email ? <span className="mt-0.5 block truncate text-xs leading-tight text-zs-dim" title={email}>{email}</span> : null}
        </span>
        <button
          type="button"
          onClick={onLogout}
          aria-label="Sign out"
          title="Sign out"
          className="inline-flex size-10 flex-none items-center justify-center rounded-full text-zs-muted transition-colors duration-150 ease-out hover:bg-zs-hover hover:text-zs-text motion-reduce:transition-none [@media(pointer:coarse)]:size-11"
        >
          <LogoutIcon className="size-[18px]" />
        </button>
      </div>
    </div>
  );
}

/** What the plane remembers in this browser (each read and write is guarded: storage can be blocked). */
const RAIL_KEY = "zs-admin-rail:v1";
const THEME_KEY = "zs-admin-theme:v1";

export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? "";
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  // the wide rail (names beside the icons) and a picked theme; both are read after the first render so the server and the browser agree, then kept
  const [railOpen, setRailOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light" | null>(null);
  const [deviceLight, setDeviceLight] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const me = useAdminData<{ name?: string; email?: string }>("/auth/me").state;
  const here = GROUPS.flatMap((g) => g.screens.map((s) => ({ group: g.label, screen: s }))).find((x) => x.screen.match(path));
  const current = here?.screen.label ?? "Admin";

  useEffect(() => {
    try { if (window.localStorage.getItem(RAIL_KEY) === "open") setRailOpen(true); } catch { /* storage blocked: the rail starts icon-only */ }
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      if (saved === "dark" || saved === "light") setTheme(saved);
    } catch { /* storage blocked: the plane follows the device */ }
  }, []);

  // with no picked theme the plane follows the device, so the switch needs to know which one that is
  useEffect(() => {
    const query = window.matchMedia("(prefers-color-scheme: light)");
    const sync = () => setDeviceLight(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  // a picked theme also sets the page's own scrollbars and form controls
  useEffect(() => {
    if (!theme) return;
    const root = document.documentElement;
    const before = root.style.colorScheme;
    root.style.colorScheme = theme;
    return () => { root.style.colorScheme = before; };
  }, [theme]);

  const light = theme ? theme === "light" : deviceLight;
  const switchTheme = () => {
    const next = light ? "dark" : "light";
    setTheme(next);
    try { window.localStorage.setItem(THEME_KEY, next); } catch { /* not kept */ }
  };
  const toggleRail = () => {
    const next = !railOpen;
    setRailOpen(next);
    try { window.localStorage.setItem(RAIL_KEY, next ? "open" : "closed"); } catch { /* not kept */ }
  };

  // choosing a screen closes the menu
  useEffect(() => { setOpen(false); }, [path]);

  // an open menu: Escape closes it and hands focus back to its button; the page is out of the way while it is open (the menu is part of the page, not laid over it)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    window.scrollTo(0, 0);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // growing past the breakpoint swaps the menu for the rail, so an open menu is closed rather than left behind
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const close = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <div className="zs-admin min-h-screen text-pretty lg:flex" data-theme={theme ?? undefined}>
      <a
        href="#zs-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-zs-text focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-zs-on-accent"
      >
        Skip to content
      </a>

      <div className="hidden flex-none p-3 pr-0 lg:block">
        <Rail path={path} open={railOpen} onToggle={toggleRail} light={light} onTheme={switchTheme} onLogout={() => logout()} />
      </div>

      <div className="min-w-0 flex-1">
        <header className="flex h-14 items-center gap-3 px-4 md:px-8 lg:hidden">
          <img src="/zerosweep-logo.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-lg object-cover" />
          <span className="min-w-0 flex-1 truncate text-sm font-medium text-zs-text">
            ZeroSweep <span className="font-normal text-zs-dim">Admin</span>
          </span>
          <button
            type="button"
            aria-label={light ? "Use dark theme" : "Use light theme"}
            onClick={switchTheme}
            className="inline-flex size-10 flex-none items-center justify-center rounded-full border border-[rgb(var(--zs-btn-line))] text-zs-text transition-colors duration-150 ease-out hover:bg-zs-hover motion-reduce:transition-none [@media(pointer:coarse)]:size-11"
          >
            {light ? <MoonIcon className="size-5" /> : <SunIcon className="size-5" />}
          </button>
          <button
            ref={button}
            type="button"
            aria-label="Admin menu"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((o) => !o)}
            className="inline-flex size-10 flex-none items-center justify-center rounded-full border border-[rgb(var(--zs-btn-line))] text-zs-text transition-colors duration-150 ease-out hover:bg-zs-hover motion-reduce:transition-none [@media(pointer:coarse)]:size-11"
          >
            {open ? <CloseIcon className="size-5" /> : <MenuIcon className="size-5" />}
          </button>
        </header>

        {open ? (
          <div id={panelId} className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-zs-deep lg:hidden">
            <div className="flex-1 px-3 pb-4 pt-2">
              <div className="mb-5"><ScreenSearch variant="menu" onOpenChange={setSearching} /></div>
              {searching ? null : <Sections path={path} />}
            </div>
            <Account me={me} onLogout={() => logout()} light={light} onTheme={switchTheme} />
          </div>
        ) : null}

        <div className={cn("mx-auto w-full max-w-[1360px] px-4 pb-6 pt-3 md:px-8 md:pb-8 lg:pb-10 lg:pt-5", open && "max-[1023px]:hidden")}>
          <div className="mb-6 hidden items-center gap-4 lg:flex">
            <p className="min-w-0 flex-1 truncate text-sm text-zs-muted">
              {here ? <>{here.group}<span aria-hidden="true" className="mx-2 text-zs-dim">/</span></> : null}
              <span className="font-medium text-zs-text">{current}</span>
            </p>
            <div className="min-w-[200px] flex-[0_1_320px]"><ScreenSearch variant="bar" /></div>
            <AccountPill me={me} />
          </div>
          <main id="zs-main" tabIndex={-1}>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
