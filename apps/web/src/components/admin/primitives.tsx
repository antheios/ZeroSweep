"use client";

import Link from "next/link";
import {
  createContext, useContext, useEffect, useId, useRef,
  type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import { formatDateTime, formatRelative } from "./format";
import { ArrowUpRightIcon, type IconProps } from "./icons";
import { EdgeFade, useScrollEdges } from "./scroll-x";

/**
 * Admin plane building blocks: round cards with a hairline border and a lit top edge, raised tiles on them, pill-shaped
 * controls (the pressed one white), status pills with a coloured dot, white primary buttons, one accent (tokens in
 * app/admin/admin.css). Status is never colour alone: every Dot/Pill sits next to, or contains, a text label.
 */

export type Tone = "ok" | "warn" | "err" | "info" | "accent" | "neutral";

/** A pill's word is plain text; the status colour is the dot beside it (the accent tone has no dot and is the colour itself). */
const PILL: Record<Tone, string> = {
  ok: "text-zs-text",
  warn: "text-zs-text",
  err: "text-zs-text",
  info: "text-zs-text",
  accent: "text-zs-accent-t",
  neutral: "text-zs-muted",
};
const DOT: Record<Tone, string> = {
  ok: "bg-zs-ok", warn: "bg-zs-warn", err: "bg-zs-err", info: "bg-zs-info", accent: "bg-zs-accent", neutral: "bg-zs-dim",
};
const TEXT: Record<Tone, string> = {
  ok: "text-zs-ok", warn: "text-zs-warn", err: "text-zs-err-t", info: "text-zs-info", accent: "text-zs-accent-t", neutral: "text-zs-muted",
};
export const toneText = (tone: Tone): string => TEXT[tone];

/** A status badge: a round chip with a dot in the status colour and the label. The accent tone is a plain label (no dot). */
export function Pill({ tone = "neutral", dot, children, className }: { tone?: Tone; dot?: boolean; children: ReactNode; className?: string }) {
  const showDot = dot ?? tone !== "accent";
  return (
    <span className={cn("inline-flex min-h-7 items-center gap-2 whitespace-nowrap rounded-full bg-zs-hover px-3 text-[13px]", PILL[tone], className)}>
      {showDot ? <Dot tone={tone} className="size-2" /> : null}
      {children}
    </span>
  );
}

/** A toggle chip: the selected one steps up a surface and takes a visible hairline; the rest stay flat. */
export const chipClass = (selected: boolean, extra = ""): string =>
  cn(
    "inline-flex min-h-9 items-center gap-2 rounded-full border px-4 text-sm transition-colors duration-150 ease-out motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11",
    selected ? "border-zs-ctl bg-zs-hover font-medium text-zs-text" : "border-zs-line bg-zs-inset text-zs-muted hover:bg-zs-hover hover:text-zs-text",
    extra,
  );

export function Dot({ tone = "neutral", className }: { tone?: Tone; className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block size-2 flex-none rounded-full", DOT[tone], className)} />;
}

export function Card({
  children, className, highlight = false, padded = true, labelledBy, id,
}: { children: ReactNode; className?: string; highlight?: boolean; padded?: boolean; labelledBy?: string; id?: string }) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("zs-card relative min-w-0 rounded-xl border bg-zs-panel", highlight ? "border-zs-ctl" : "border-zs-line", padded && "p-5", className)}
    >
      {children}
    </section>
  );
}

/**
 * `level` is the heading level of the title: 2 by default; 3 for a card that sits under a SectionLabel (which is the h2).
 */
export function CardHead({ title, sub, right, id, className, level = 2 }: { title: ReactNode; sub?: ReactNode; right?: ReactNode; id?: string; className?: string; level?: 2 | 3 }) {
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-x-4 gap-y-2", className)}>
      <div className="min-w-0">
        <Heading id={id} tabIndex={id ? -1 : undefined} className="text-lg font-normal leading-snug tracking-[-0.01em] text-zs-text text-balance">{title}</Heading>
        {sub ? <p className="mt-1 text-sm leading-relaxed text-zs-muted">{sub}</p> : null}
      </div>
      {right ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

/**
 * Names a group of cards on a page ("Business", "Platform"). Small, upper-case and quiet on purpose: it sorts the page
 * into a few parts without competing with the page title above it or the card titles under it.
 */
export function SectionLabel({ children, id, right, drag }: { children: ReactNode; id?: string; right?: ReactNode; drag?: boolean }) {
  return (
    <div data-sort-handle={drag ? "" : undefined} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-zs-line pb-2">
      <h2 id={id} tabIndex={id ? -1 : undefined} className="text-xs font-medium uppercase tracking-[0.12em] text-zs-muted">{children}</h2>
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

/** A SectionLabel and the cards it names: the unit every screen is built from, so the gap under a label and between groups is the same everywhere. */
export function Group({ label, id, right, drag, children }: { label: string; id?: string; right?: ReactNode; drag?: boolean; children: ReactNode }) {
  return (
    <div className="grid gap-3">
      <SectionLabel id={id} right={right} drag={drag}>{label}</SectionLabel>
      {children}
    </div>
  );
}

/** An audit code or other identifier inside a sentence, set as inline code. */
export function Src({ children }: { children: ReactNode }) {
  return <span className="inline-flex max-w-full items-center break-all rounded-md bg-zs-inset px-1.5 py-px font-mono text-xs leading-snug text-zs-muted">{children}</span>;
}

/**
 * The top of a screen: the title, one line saying what the screen is, and the actions. What a screen has to explain beyond
 * that (what it does not show, how its actions are checked) goes in `more`, a closed "About this screen" note, so the
 * explanation is one tap away and does not push the first figures off a phone.
 */
export function PageTitle({ title, lead, more, actions }: { title: string; lead?: ReactNode; more?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="relative mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 max-w-[640px] max-sm:w-full">
        <h1 className="text-[26px] font-normal leading-tight tracking-[-0.02em] text-zs-text text-balance md:text-[30px]">{title}</h1>
        {lead ? <p className="mt-1.5 max-w-[640px] text-sm leading-relaxed text-zs-muted">{lead}</p> : null}
        {more ? (
          <details className="group mt-1 max-w-[640px]">
            <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-1 rounded-md text-xs text-zs-muted transition-colors duration-150 ease-out hover:text-zs-text motion-reduce:transition-none [&::-webkit-details-marker]:hidden [@media(pointer:coarse)]:min-h-11">
              About this screen
              <span aria-hidden="true" className="text-xs group-open:hidden">▾</span>
              <span aria-hidden="true" className="hidden text-xs group-open:inline">▴</span>
            </summary>
            <div className="grid gap-2 pb-1 text-sm leading-relaxed text-zs-muted">{more}</div>
          </details>
        ) : null}
      </div>
      {actions ? <div className="ml-auto flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/**
 * The row of stat cards. Columns follow the card count so a row never ends in an orphan: four cards are 4 across
 * on a laptop and 2 x 2 below that, phones included; three are 3 across or stacked; five are 5 across or 2 across with the
 * last card spanning, so no row ends in a gap.
 * (The breakpoints are viewport widths because the page's sidebar takes a fixed share of them: 240 px from 1024 px up.)
 */
const KPI_COLS = {
  3: "grid-cols-1 min-[900px]:grid-cols-3",
  4: "grid-cols-2 min-[1180px]:grid-cols-4",
  5: "grid-cols-2 [&>:last-child:nth-child(odd)]:col-span-2 min-[1280px]:grid-cols-5 min-[1280px]:[&>:last-child:nth-child(odd)]:col-span-1 min-[1280px]:[&_.zs-kpi-value]:text-[28px]",
} as const;
/** The grid classes of a row of `count` figure cards (a screen that makes the row itself, to let it be rearranged, uses these). */
export const kpiGridClass = (count: keyof typeof KPI_COLS) => cn("grid gap-3 min-[480px]:gap-4", KPI_COLS[count]);
export function KpiGrid({ count, children }: { count: keyof typeof KPI_COLS; children: ReactNode }) {
  return <div className={kpiGridClass(count)}>{children}</div>;
}

/** The size class of a figure: it steps down as the text gets longer, so a big count stays inside a narrow card. */
function figureSize(value: ReactNode, full: string, mid: string, small: string, midAt: number, smallAt: number): string {
  const len = typeof value === "string" || typeof value === "number" ? String(value).length : 0;
  return len > smallAt ? small : len > midAt ? mid : full;
}

/**
 * A stat card, the same one on every screen: an icon and the label, a round arrow to where the figure comes from (when there
 * is such a place), the figure with its change badge beside it, and a quiet line underneath.
 *
 * From 480 px the top row is icon, label and arrow, as on the Revenue screen. A phone's two-across cards are too narrow for
 * that ("Organizations" and an arrow side by side split the word), so there the top row holds only the icon and the arrow and
 * the label sits under it with the card's full width. The top row is as tall as the arrow whether or not there is one, so the
 * figures of a row line up. The badge wraps under the figure when there is no room beside it.
 */
export function Kpi({ label, value, delta, foot, icon: Icon, href, to }: {
  label: string; value: ReactNode; delta?: ReactNode; foot?: ReactNode; icon?: (p: IconProps) => JSX.Element; href?: string; to?: string;
}) {
  const arrow = "col-start-2 row-start-1 inline-flex size-9 flex-none items-center justify-center justify-self-end rounded-full border border-[rgb(var(--zs-btn-line))] bg-zs-inset text-zs-muted transition-colors duration-150 ease-out hover:bg-zs-hover hover:text-zs-text motion-reduce:transition-none min-[480px]:col-start-3 [@media(pointer:coarse)]:size-11";
  const decorated = Icon !== undefined || href !== undefined;
  return (
    <Card className="zs-kpi p-4 min-[480px]:p-5">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 min-[480px]:grid-cols-[auto_1fr_auto]">
        {decorated ? <span className="col-start-1 row-start-1 flex min-h-9 items-center [@media(pointer:coarse)]:min-h-11">{Icon ? <Icon className="size-4 flex-none text-zs-muted" /> : null}</span> : null}
        <p className={cn("zs-kpi-label min-w-0 break-words text-[13px] leading-snug text-zs-muted", decorated && "col-span-2 row-start-2 mt-1 min-[480px]:col-span-1 min-[480px]:col-start-2 min-[480px]:row-start-1 min-[480px]:mt-0")}>{label}</p>
        {href ? (
          href.startsWith("/")
            ? <Link href={href} aria-label={`Go to ${to ?? label}`} className={arrow}><ArrowUpRightIcon width={16} height={16} /></Link>
            : <a href={href} aria-label={`Go to ${to ?? label}`} className={arrow}><ArrowUpRightIcon width={16} height={16} /></a>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-2 min-[480px]:mt-4">
        <p className={cn("zs-kpi-value font-medium leading-none tracking-[-0.02em] tabular-nums text-zs-text", figureSize(value, "text-[30px] min-[480px]:text-[34px]", "text-[24px] min-[480px]:text-[28px]", "text-lg", 6, 10))}>{value}</p>
        {delta ? <div className="zs-kpi-delta">{delta}</div> : null}
      </div>
      {foot ? <div className="zs-kpi-foot mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs tabular-nums text-zs-muted">{foot}</div> : null}
    </Card>
  );
}

/** A small stat for the numbers that belong to one card: a label (with an optional colour key), the figure and a quiet line. `bare` drops the box, for a strip of stats that a card sets apart with its own divider. */
export function Tile({ label, value, sub, color, bare }: { label: ReactNode; value: ReactNode; sub?: ReactNode; color?: string; bare?: boolean }) {
  return (
    <div className={cn("min-w-0", !bare && "rounded-lg border border-zs-line bg-zs-inset/60 p-3.5")}>
      <p className="flex items-center gap-2 text-xs text-zs-muted">
        {color ? <span aria-hidden="true" className="size-2 flex-none rounded-full" style={{ background: color }} /> : null}
        <span className="truncate">{label}</span>
      </p>
      <p className="mt-2 text-xl font-medium leading-none tracking-tight tabular-nums text-zs-text">{value}</p>
      {sub ? <p className="mt-1.5 text-xs tabular-nums text-zs-dim">{sub}</p> : null}
    </div>
  );
}

/** A round raised button that is a link: the way from a card to the screen behind its numbers. */
export function RoundLink({ href, label }: { href: string; label: string }) {
  return <Link href={href} aria-label={label} className="zs-round"><ArrowUpRightIcon className="size-[18px]" /></Link>;
}

const TILE_COLS = { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3" } as const;
/** A row of StatTiles on a card: one to three across, at every width. */
export function StatTiles({ count, label, children }: { count: keyof typeof TILE_COLS; label: string; children: ReactNode }) {
  return <ul aria-label={label} className={cn("grid gap-2.5", TILE_COLS[count])}>{children}</ul>;
}

/**
 * One figure as a small raised tile on a card: what it is, the figure, a quiet line, and optionally a meter of thin ticks
 * lit to `meter` (a share, 0 to 100) in `color`. The meter is drawn only; the quiet line says the same share in words.
 */
export function StatTile({ label, value, sub, color, meter }: { label: ReactNode; value: ReactNode; sub?: ReactNode; color?: string; meter?: number }) {
  // the figure is sized to the tile (admin.css .zs-figure): 26px, smaller as the text gets longer or the tile narrower
  const chars = typeof value === "string" || typeof value === "number" ? Math.max(3, String(value).length) : 4;
  return (
    <li className="zs-tile flex min-w-0 flex-col p-3 min-[480px]:p-3.5">
      <p className="text-[13px] leading-snug text-zs-muted">{label}</p>
      <p className="zs-figure mt-2 font-normal leading-none tracking-[-0.02em] tabular-nums text-zs-text" style={{ "--chars": chars } as CSSProperties}>{value}</p>
      {sub ? <p className="mt-2 text-xs leading-snug tabular-nums text-zs-muted">{sub}</p> : null}
      {meter !== undefined ? (
        <div aria-hidden="true" className="relative mt-auto box-content h-3 pt-3">
          <span className="zs-ticks absolute inset-x-0 bottom-0 h-3" style={{ "--tick": "rgb(var(--zs-ctl-line) / 0.35)" } as CSSProperties} />
          <span className="zs-ticks absolute bottom-0 left-0 h-3" style={{ "--tick": color ?? "rgb(var(--zs-accent))", width: meter > 0 ? `max(3px, ${Math.min(100, meter)}%)` : 0 } as CSSProperties} />
        </div>
      ) : null}
    </li>
  );
}

const CALLOUT: Record<Exclude<Tone, "neutral" | "accent">, { box: string; title: string }> = {
  info: { box: "zs-glass border-zs-line bg-zs-panel", title: "text-zs-text" },
  ok: { box: "zs-glass border-zs-line bg-zs-panel", title: "text-zs-text" },
  warn: { box: "zs-glass zs-tint-warn border-zs-warn/30", title: "text-zs-warn" },
  err: { box: "zs-glass zs-tint-err border-zs-err/30", title: "text-zs-err-t" },
};

export function Callout({ tone = "info", title, children, className, action }: { tone?: keyof typeof CALLOUT; title?: string; children?: ReactNode; className?: string; action?: ReactNode }) {
  const t = CALLOUT[tone];
  if (action !== undefined) {
    // The slim form: one row (a title, a short summary, then the way to the detail), so a warning on a page that is not
    // about it stays a bar and not the biggest thing on the page.
    return (
      <div role={tone === "err" ? "alert" : "status"} className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border px-5 py-3 text-sm text-zs-text", t.box, className)}>
        {title ? <p className={cn("flex items-center gap-2 font-medium", t.title)}><Dot tone={tone} />{title}</p> : null}
        {children ? <p className="text-zs-muted">{children}</p> : null}
        <div className="min-[560px]:ml-auto">{action}</div>
      </div>
    );
  }
  return (
    <div role={tone === "err" ? "alert" : "status"} className={cn("rounded-lg border px-5 py-4 text-sm leading-relaxed text-zs-text", t.box, className)}>
      {title ? <p className={cn("flex items-center gap-2 font-medium", t.title)}><Dot tone={tone} />{title}</p> : null}
      {children ? <div className={title ? "mt-1 text-zs-muted" : "text-zs-muted"}>{children}</div> : null}
    </div>
  );
}

// ---- controls --------------------------------------------------------------

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
const BUTTON: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-zs-text text-zs-on-accent shadow-sm hover:bg-zs-text/85",
  secondary: "border-[rgb(var(--zs-btn-line))] bg-zs-inset text-zs-text shadow-sm hover:bg-zs-hover",
  ghost: "border-transparent bg-transparent text-zs-muted hover:bg-zs-hover hover:text-zs-text",
  danger: "border-zs-err/50 bg-zs-err/10 text-zs-err-t hover:bg-zs-err/20",
};

export function Spinner({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={cn("size-4 animate-spin motion-reduce:animate-pulse", className)} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <circle cx="12" cy="12" r="9" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" />
    </svg>
  );
}

/**
 * While `busy`, the spinner sits over the label and the label stays where it is, hidden but still there. A spinner
 * beside the label made the button 24 px wider for as long as the action ran; this way it keeps its size, and the
 * label keeps the button's accessible name.
 */
export function Button({
  variant = "secondary", busy = false, className, children, disabled, type = "button", ...rest
}: { variant?: ButtonVariant; busy?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(
        "relative inline-flex min-h-9 items-center justify-center whitespace-nowrap rounded-full border px-5 text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none",
        "disabled:cursor-not-allowed disabled:opacity-50 [@media(pointer:coarse)]:min-h-11",
        BUTTON[variant], className,
      )}
      {...rest}
    >
      {busy ? <Spinner className="absolute inset-0 m-auto" /> : null}
      <span className={cn("inline-flex items-center gap-2", busy && "opacity-0")}>{children}</span>
    </button>
  );
}

/** 14 px, and 16 px on a touch screen: below 16 px a phone zooms the page in when a field takes focus. */
const CONTROL =
  "min-h-9 w-full rounded-lg border border-zs-ctl bg-zs-bg px-3 text-sm text-zs-text shadow-sm transition-colors duration-150 ease-out placeholder:text-zs-dim focus:border-zs-accent-t disabled:opacity-50 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base";

/** What a Field tells the control inside it: which note (the hint, or the error) describes it, and whether it is rejected. */
const FieldNote = createContext<{ id: string; has: boolean; invalid: boolean } | null>(null);

/** Ties a control to its Field's note. Props the caller sets on the control itself come later and win. */
function useFieldNote() {
  const note = useContext(FieldNote);
  return note ? { "aria-describedby": note.has ? note.id : undefined, "aria-invalid": note.invalid ? true : undefined } : {};
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  const note = useFieldNote();
  return <input className={cn(CONTROL, className)} {...note} {...rest} />;
}
export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  const note = useFieldNote();
  return <select className={cn(CONTROL, "pr-8", className)} {...note} {...rest}>{children}</select>;
}
export function TextArea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const note = useFieldNote();
  return <textarea className={cn(CONTROL, "min-h-[84px] py-2.5 leading-relaxed", className)} {...note} {...rest} />;
}

/**
 * A label that wraps its control (implicit association), with optional hint and error. The hint, or the error when
 * there is one, is the control's description, and an error also marks it invalid, so a screen reader reads either
 * when the field gets focus and not only when the error first appears.
 */
export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string }) {
  const noteId = useId();
  const note = error ? (
    <p id={noteId} role="alert" className="text-sm leading-relaxed text-zs-err-t">{error}</p>
  ) : hint ? (
    <p id={noteId} className="text-sm leading-relaxed text-zs-muted">{hint}</p>
  ) : null;
  return (
    <FieldNote.Provider value={{ id: noteId, has: note !== null, invalid: Boolean(error) }}>
      <div className={cn("grid content-start gap-2", className)}>
        <label className="grid content-start gap-2">
          <span className="text-sm font-medium text-zs-text">{label}</span>
          {children}
        </label>
        {note}
      </div>
    </FieldNote.Provider>
  );
}

// ---- tables ----------------------------------------------------------------

export function TableWrap({ children, label, minWidth = 640, compact = false }: { children: ReactNode; label: string; minWidth?: number; compact?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  // Where the table is wider than its card it scrolls sideways: a fade at the cut edge says so (the stacked layout
  // below 660 px does not scroll, so no fade shows there).
  const { end } = useScrollEdges(ref);
  // compact: a narrow frame shows a row as a short block (name, status, then one muted line) instead of one
  // label/value line per column; the column order is the table's own (see admin.css).
  // Stacked layout (admin.css, narrow frames): each cell shows its column's
  // header as a label. The headers live in the thead, so stamp them onto the
  // cells by column after render; full-width (colSpan) cells keep no label.
  // A cell that spans columns uses up that many headers, so the column is
  // counted by span, not by cell: after a note that spans four columns, the
  // next cell belongs to the fifth header, not the second.
  useEffect(() => {
    const table = ref.current?.querySelector("table");
    if (!table) return;
    const heads = [...table.querySelectorAll("thead th")].map((th) => th.textContent?.trim() ?? "");
    table.querySelectorAll("tbody tr").forEach((tr) => {
      let col = 0;
      [...tr.children].forEach((cell) => {
        const at = col;
        col += (cell as HTMLTableCellElement).colSpan || 1;
        if (cell.tagName !== "TD") return;
        const td = cell as HTMLTableCellElement;
        if (td.colSpan > 1 || !heads[at]) td.removeAttribute("data-label");
        else td.dataset.label = heads[at];
        // A cell with nothing in it (an Actions cell with no action available)
        // would stack as a bare label; hide it in the stacked layout.
        const blank = (td.textContent ?? "").trim() === "" && !td.querySelector("button, a, input, select, textarea");
        td.classList.toggle("zs-cell-empty", blank);
      });
    });
  });
  return (
    <div className="relative">
      <div ref={ref} data-stack={compact ? "compact" : undefined} className="zs-tablewrap relative max-w-full overflow-x-auto [container-type:inline-size]">
        <table aria-label={label} className="w-full border-collapse text-left text-sm" style={{ minWidth }}>
          {children}
        </table>
      </div>
      <EdgeFade show={end} />
    </div>
  );
}
/**
 * Full-width content inside a table row (a form, a note). On a screen narrower than the table it stays pinned to the
 * visible part of the scrolling wrapper instead of running off the edge; where the table fits it is just the cell.
 */
export function RowBox({ children }: { children: ReactNode }) {
  return <div className="sticky left-4 w-[calc(100cqw-2rem)]">{children}</div>;
}
export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th scope="col" className={cn("whitespace-nowrap border-b border-zs-line px-4 py-3 text-xs font-medium text-zs-muted", className)}>
      {children}
    </th>
  );
}
export function Td({ children, className, colSpan }: { children?: ReactNode; className?: string; colSpan?: number }) {
  return <td colSpan={colSpan} className={cn("border-b border-zs-line2 px-4 py-3 align-middle tabular-nums text-zs-muted", className)}>{children}</td>;
}

export function Mono({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return <span title={title} className={cn("font-mono text-xs", className)}>{children}</span>;
}

/** A timestamp as "5 min ago" with the exact local date-time on hover and for assistive tech. */
export function When({ value }: { value: string | null | undefined }) {
  if (!value) return <>—</>;
  return <time dateTime={value} title={formatDateTime(value)} className="tabular-nums">{formatRelative(value)}</time>;
}

export function TextLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex min-h-9 items-center gap-1 text-sm font-medium text-zs-accent-t underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11", className)}
    >
      {children}
    </Link>
  );
}

/**
 * A switch between a few views of the same data (the activity chart's Scans / Findings): a row of toggle buttons in
 * one pill-shaped track, the pressed one white (black in light mode). Each is a button with `aria-pressed`, so a screen reader says
 * which one is on; it changes the view in place and does not navigate, which is what tabs are for.
 */
export function Segmented<T extends string>({
  label, options, value, onChange, scroll,
}: { label: string; options: Array<{ id: T; label: ReactNode }>; value: T; onChange: (id: T) => void; scroll?: boolean }) {
  return (
    <div role="group" aria-label={label} className={cn("zs-seg inline-flex gap-0.5 rounded-full border border-zs-line p-1", scroll && "max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden")}>
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.id)}
            className={cn(
              "inline-flex min-h-8 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[13px] transition-colors duration-150 ease-out motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11",
              on ? "bg-zs-text font-medium text-zs-on-accent" : "text-zs-muted hover:text-zs-text",
            )}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Tabs in the WAI-ARIA pattern: one tab in the page's tab order at a time,
 * arrow keys / Home / End move between tabs. The caller renders the panel
 * with role="tabpanel", id `${idPrefix}-panel-${id}` and aria-labelledby
 * `${idPrefix}-tab-${id}`.
 */
/** A tab's text plus an optional count, in one format everywhere: the count is plain muted figures, not a badge. */
export function TabLabel({ children, count }: { children: ReactNode; count?: number | string | null }) {
  return <>{children}{count !== undefined && count !== null ? <span className="tabular-nums text-zs-muted">{count}</span> : null}</>;
}

/**
 * A row of tabs. When they do not fit the width the row scrolls sideways and says so with the same soft fade the
 * section menu and the tables use, and the selected tab is kept in view clear of the fades. `surface` names what the
 * row sits on: `panel` inside a card, `page` on the admin background.
 */
export function Tabs<T extends string>({
  label, tabs, value, onChange, idPrefix, surface = "panel",
}: {
  label: string; tabs: Array<{ id: T; label: ReactNode }>; value: T; onChange: (id: T) => void; idPrefix: string;
  surface?: "panel" | "page";
}) {
  const row = useRef<HTMLDivElement | null>(null);
  const { start, end } = useScrollEdges(row);
  // The browser scrolls a focused tab into view only when almost none of it shows, which would leave the one just
  // chosen half under a fade. So whenever the selection changes, bring it clear of both (the row's scroll padding is
  // their width). A row that fits has nothing to scroll.
  useEffect(() => {
    const el = row.current;
    const tab = el?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    if (!el || !tab || el.scrollWidth <= el.clientWidth) return;
    const css = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const at = tab.getBoundingClientRect();
    const before = at.left - (box.left + (parseFloat(css.scrollPaddingLeft) || 0));
    const after = at.right - (box.right - (parseFloat(css.scrollPaddingRight) || 0));
    if (before < 0) el.scrollLeft += before;
    else if (after > 0) el.scrollLeft += after;
  }, [value]);
  return (
    <div className="relative border-b border-zs-line">
      <div ref={row} role="tablist" aria-label={label} className="-mb-px flex scroll-px-10 gap-x-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((t, i) => {
          const selected = t.id === value;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={selected ? `${idPrefix}-panel-${t.id}` : undefined}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(t.id)}
              onKeyDown={(e) => {
                let next = -1;
                if (e.key === "ArrowRight") next = (i + 1) % tabs.length;
                else if (e.key === "ArrowLeft") next = (i - 1 + tabs.length) % tabs.length;
                else if (e.key === "Home") next = 0;
                else if (e.key === "End") next = tabs.length - 1;
                if (next === -1) return;
                e.preventDefault();
                onChange(tabs[next].id);
                setTimeout(() => document.getElementById(`${idPrefix}-tab-${tabs[next].id}`)?.focus(), 0);
              }}
              className={cn(
                "inline-flex min-h-11 flex-none items-center gap-2 whitespace-nowrap border-b-2 px-4 text-sm font-medium transition-[color,background-color,border-color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none",
                selected ? "border-zs-text text-zs-text" : "border-transparent text-zs-muted hover:text-zs-text",
              )}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      <EdgeFade edge="start" show={start} surface={surface} />
      <EdgeFade show={end} surface={surface} />
    </div>
  );
}
