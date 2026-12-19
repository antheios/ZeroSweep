"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { dayLabel } from "./charts";
import { CalendarIcon } from "./icons";
import { Button, Field, TextInput } from "./primitives";

/**
 * A span of time to show. A span the user picked is two ISO instants ("2026-12-05T18:30:00.000Z"): `from` included, `to` not.
 * The API's own default is two UTC days ("2026-12-06" to "2026-12-19", both included); the page only reads those.
 */
export interface DateRangeValue { from: string; to: string }
/** A span and the quick choice it came from (null when typed in), so Refresh can move a "last 24 hours" on to now. */
export interface PickedRange { range: DateRangeValue; preset: PresetId | null }

/** The API takes spans of at least an hour and at most this many days (see dashboard-range.ts in the API). */
export const MAX_RANGE_DAYS = 90;
const MIN_MS = 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const FIRST_INPUT = "2000-01-01T00:00";

const pad = (n: number) => String(n).padStart(2, "0");
const isInstant = (v: string) => v.length > 10;
const isoMinute = (ms: number) => new Date(Math.floor(ms / 60000) * 60000).toISOString();

/** Milliseconds → the text of a date and time field, in the viewer's own time zone: "2026-12-19T17:30". */
export function toInput(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** The text of a date and time field (local time) → milliseconds, NaN when it is not a full date and time. */
const fromInput = (text: string) => (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text) ? new Date(text).getTime() : NaN);

const PRESETS = [
  { id: "6h", label: "6 hours", hours: 6 },
  { id: "24h", label: "24 hours", hours: 24 },
  { id: "7d", label: "7 days", days: 7 },
  { id: "14d", label: "14 days", days: 14 },
  { id: "30d", label: "30 days", days: 30 },
  { id: "90d", label: "90 days", days: 90 },
] as const;
export type PresetId = (typeof PRESETS)[number]["id"];

/**
 * A quick choice as a span ending now, starting on a clock boundary of the viewer's own time zone: hours count back to the start of
 * that hour, the current one included ("6 hours" starts at the top of the hour five hours ago); days count back to the start of that
 * day, today included ("7 days" starts at midnight six days ago). The newest point is the hour or day still running.
 */
export function presetRange(id: PresetId, now = Date.now()): DateRangeValue {
  const p = PRESETS.find((x) => x.id === id) ?? PRESETS[3];
  const to = Math.floor(now / 60000) * 60000;
  const start = new Date(to);
  if ("hours" in p) {
    start.setMinutes(0, 0, 0);
    return { from: new Date(start.getTime() - (p.hours - 1) * HOUR_MS).toISOString(), to: new Date(to).toISOString() };
  }
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (p.days - 1));
  return { from: start.toISOString(), to: new Date(to).toISOString() };
}

/** "24 hours", "7 days": the quick choice's own name, which is also how long the "new in …" window is called when it came from one. */
export const presetLabel = (id: PresetId) => PRESETS.find((p) => p.id === id)?.label ?? "";

/** Whether `value` is what that quick choice gave when it ended (same start). */
const isPreset = (value: DateRangeValue, id: PresetId) => isInstant(value.from) && isInstant(value.to) && presetRange(id, Date.parse(value.to)).from === value.from;

/** Why a draft (the text of the two fields) cannot be applied, or null when it can. */
export function rangeProblem(draft: DateRangeValue, now = Date.now()): string | null {
  const from = fromInput(draft.from);
  const to = fromInput(draft.to);
  if (!Number.isFinite(from) || !Number.isFinite(to)) return "Pick both dates and times.";
  if (draft.from < FIRST_INPUT) return "The start cannot be before 2000.";
  if (to > now + 60000) return "The end cannot be in the future.";
  if (from >= to) return "The start must be before the end.";
  if (to - from < MIN_MS) return "Pick at least 1 hour.";
  const days = (to - from) / DAY_MS;
  return days > MAX_RANGE_DAYS ? `Pick at most ${MAX_RANGE_DAYS} days (this is ${Math.ceil(days)}).` : null;
}

/** The draft as the span the API takes. */
const asRange = (draft: DateRangeValue): DateRangeValue => ({ from: isoMinute(fromInput(draft.from)), to: isoMinute(Math.min(fromInput(draft.to), Date.now())) });

/** What the fields start from: the span being shown when it is a picked one, otherwise the last 14 days. */
function draftOf(value: DateRangeValue | null): DateRangeValue {
  const r = value && isInstant(value.from) && isInstant(value.to) ? value : presetRange("14d");
  return { from: toInput(Date.parse(r.from)), to: toInput(Date.parse(r.to)) };
}

/** "Dec 5" and, off the clock's midnight, "Dec 5, 17:30"; the year too when it is not this year. The viewer's own time zone. */
function stamp(ms: number, always = false): string {
  const d = new Date(ms);
  const date = d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) });
  const midnight = d.getHours() === 0 && d.getMinutes() === 0;
  return midnight && !always ? date : `${date}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** The span as text: "Dec 13 – Dec 19, 17:29" for a picked one (the end always with its time: it is not included), "Dec 6 – Dec 19" for the default days. */
export function rangeText(r: DateRangeValue): string {
  if (isInstant(r.from) && isInstant(r.to)) return `${stamp(Date.parse(r.from))} – ${stamp(Date.parse(r.to), true)}`;
  const day = (v: string) => { const y = v.slice(0, 4); return y === String(new Date().getUTCFullYear()) ? dayLabel(v) : `${dayLabel(v)}, ${y}`; };
  return `${day(r.from)} – ${day(r.to)}`;
}

/** Whether the newest point of a picked span covers only part of an hour or a day (the span does not divide into whole points). */
export function lastPointIsPartial(r: DateRangeValue, step: "day" | "hour"): boolean {
  if (!isInstant(r.from) || !isInstant(r.to)) return false;
  return (Date.parse(r.to) - Date.parse(r.from)) % (step === "hour" ? HOUR_MS : DAY_MS) !== 0;
}

/** How long a "new in …" window is: "7 days", "1 day", "24 hours", "90 minutes" ("1 h 30 min"), "13.7 days". */
export function spanText(ms: number): string {
  if (ms % DAY_MS === 0) { const n = ms / DAY_MS; return `${n} ${n === 1 ? "day" : "days"}`; }
  if (ms < 72 * HOUR_MS) {
    const h = Math.floor(ms / HOUR_MS);
    const m = Math.round((ms % HOUR_MS) / 60000);
    if (m === 0) return `${h} ${h === 1 ? "hour" : "hours"}`;
    return h === 0 ? `${m} min` : `${h} h ${m} min`;
  }
  return `${Math.round((ms / DAY_MS) * 10) / 10} days`;
}

/**
 * The text of one point of the series: its `key` is a UTC day ("2026-12-05", the default) or the instant the point starts at.
 * `label` names it ("Dec 5", "Dec 19, 17:30"), `tick` goes under the line ("5", "17:30").
 */
export function pointText(step: "day" | "hour") {
  return {
    label: (key: string) => (isInstant(key) ? stamp(Date.parse(key), step === "hour") : dayLabel(key)),
    tick: (key: string) => {
      if (!isInstant(key)) return String(Number(key.slice(8, 10)) || key);
      const d = new Date(key);
      return step === "hour" ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : String(d.getDate());
    },
  };
}

/**
 * (On a phone the panel is as wide as the page header it sits under; from 640px up it hangs under the button.)
 * The span the page shows, as one button ("Dec 13 – Dec 19, 17:29") that opens a small panel: quick choices that apply at once,
 * and a start and an end, each a date and a time, with Apply. `value` is what the page is showing (the API's default 14 days when
 * none was picked; null until the API has said which); `onChange(null)` goes back to that. Times are in the viewer's own time zone. The panel says what the span
 * changes and what it does not.
 */
export function DateRange({ value, custom, onChange }: { value: DateRangeValue | null; custom: boolean; onChange: (next: PickedRange | null) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRangeValue>(() => draftOf(value));
  const [now, setNow] = useState(() => Date.now());
  const box = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key); };
  }, [open]);

  const problem = rangeProblem(draft, now);
  const apply = (next: PickedRange) => { setOpen(false); onChange(next); };
  const spanMs = fromInput(draft.to) - fromInput(draft.from);
  const hourly = problem === null && spanMs <= 48 * HOUR_MS;

  return (
    <div ref={box} className="sm:relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={() => { if (!open) { setDraft(draftOf(value)); setNow(Date.now()); } setOpen(!open); }}
        className="zs-glass-fill inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-full border border-zs-ctl px-4 text-sm font-medium tabular-nums text-zs-text transition-colors duration-150 hover:bg-zs-hover motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11"
      >
        <CalendarIcon className="size-4 text-zs-muted" />
        <span><span className="sr-only">Dates shown: </span>{value ? rangeText(value) : "Last 14 days"}</span>
      </button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Choose the dates and times to show"
          className="zs-glass-pop absolute top-full z-40 mt-2 grid gap-4 rounded-xl border border-zs-line p-4 max-sm:inset-x-0 sm:right-0 sm:w-[22rem]"
        >
          <div className="grid gap-2">
            <p className="text-sm font-medium text-zs-text">Last</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((p) => {
                const on = custom && value !== null && isPreset(value, p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => apply({ range: presetRange(p.id), preset: p.id })}
                    className={cn("min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11", on ? "border-transparent bg-zs-text text-zs-on-accent" : "border-zs-line text-zs-muted hover:bg-zs-hover hover:text-zs-text")}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid gap-3">
            <Field label="From">
              <TextInput type="datetime-local" min={FIRST_INPUT} max={toInput(now)} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </Field>
            <Field label="To">
              <TextInput type="datetime-local" min={FIRST_INPUT} max={toInput(now)} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </Field>
          </div>
          <p role={problem ? "alert" : undefined} className={cn("text-sm leading-snug", problem ? "text-zs-err-t" : "text-zs-muted")}>
            {problem ?? (
              <>
                {hourly ? "One point per hour." : "One point per day."} Times are in your time zone. The chart and the “new in” figures follow these dates; totals and the breakdowns show how things stand now.
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="primary" disabled={problem !== null} onClick={() => apply({ range: asRange(draft), preset: null })}>Apply</Button>
            {custom ? <button type="button" onClick={() => { setOpen(false); onChange(null); }} className="min-h-9 text-sm font-medium text-zs-accent-t underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11">Back to the last 14 days</button> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
