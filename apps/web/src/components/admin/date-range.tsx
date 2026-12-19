"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { dayLabel } from "./charts";
import { CalendarIcon } from "./icons";
import { Button, Field, TextInput } from "./primitives";

/** A range of UTC calendar days, both included: "2026-12-05" to "2026-12-18". */
export interface DateRangeValue { from: string; to: string }

/** The API takes at most this many days (see dashboard-range.ts in the API). */
export const MAX_RANGE_DAYS = 90;
const FIRST_DAY = "2000-01-01";
const DAY_MS = 24 * 60 * 60 * 1000;

const isoDay = (t: number) => new Date(t).toISOString().slice(0, 10);
const time = (day: string) => Date.parse(`${day}T00:00:00Z`);
const validDay = (day: string) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(time(day)) && isoDay(time(day)) === day;

/** Today as a UTC day: the API reads and writes days as UTC dates, and so does the chart. */
export const today = () => isoDay(Date.now());
/** The last `days` days, today included. */
export const lastDays = (days: number): DateRangeValue => ({ from: isoDay(Date.now() - (days - 1) * DAY_MS), to: today() });

/** Why a draft cannot be applied, or null when it can. */
export function rangeProblem(r: DateRangeValue): string | null {
  if (!validDay(r.from) || !validDay(r.to)) return "Pick both dates.";
  if (r.from < FIRST_DAY) return "The first date cannot be before 2000.";
  if (r.to > today()) return "The last date cannot be in the future.";
  if (r.from > r.to) return "The first date cannot be after the last.";
  const days = Math.round((time(r.to) - time(r.from)) / DAY_MS) + 1;
  return days > MAX_RANGE_DAYS ? `Pick at most ${MAX_RANGE_DAYS} days (this is ${days}).` : null;
}

const PRESETS = [7, 14, 30, 90];
const sameRange = (a: DateRangeValue, b: DateRangeValue) => a.from === b.from && a.to === b.to;

/** "Dec 5", and the year too when it is not this year. */
function shortDay(day: string): string {
  const y = day.slice(0, 4);
  return y === today().slice(0, 4) ? dayLabel(day) : `${dayLabel(day)}, ${y}`;
}

/**
 * (On a phone the panel is as wide as the page header it sits under; from 640px up it hangs under the button.)
 * The dates the page shows, as one button ("Dec 5 – Dec 18") that opens a small panel: four quick ranges that apply at
 * once, and two date fields with Apply. `value` is the range the page is showing (the default 14 days when none was picked);
 * `onChange(null)` goes back to the default. The panel says what the dates change and what they do not.
 */
export function DateRange({ value, custom, onChange }: { value: DateRangeValue; custom: boolean; onChange: (next: DateRangeValue | null) => void }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRangeValue>(value);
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

  const problem = rangeProblem(draft);
  const apply = (next: DateRangeValue) => { setOpen(false); onChange(next); };
  const label = `${shortDay(value.from)} – ${shortDay(value.to)}`;

  return (
    <div ref={box} className="sm:relative">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-haspopup="dialog"
        onClick={() => { if (!open) setDraft(value); setOpen(!open); }}
        className="zs-glass-fill inline-flex min-h-9 items-center gap-2 whitespace-nowrap rounded-full border border-zs-ctl px-4 text-sm font-medium tabular-nums text-zs-text transition-colors duration-150 hover:bg-zs-hover motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11"
      >
        <CalendarIcon className="size-4 text-zs-muted" />
        <span><span className="sr-only">Dates shown: </span>{label}</span>
      </button>
      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Choose the dates to show"
          className="zs-glass-pop absolute top-full z-40 mt-2 grid gap-4 rounded-xl border border-zs-line p-4 max-sm:inset-x-0 sm:right-0 sm:w-[22rem]"
        >
          <div className="grid gap-2">
            <p className="text-sm font-medium text-zs-text">Last</p>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((n) => {
                const r = lastDays(n);
                const on = sameRange(value, r);
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={on}
                    onClick={() => apply(r)}
                    className={cn("min-h-9 rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none [@media(pointer:coarse)]:min-h-11", on ? "border-transparent bg-zs-text text-zs-on-accent" : "border-zs-line text-zs-muted hover:bg-zs-hover hover:text-zs-text")}
                  >
                    {n} days
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From">
              <TextInput type="date" min={FIRST_DAY} max={today()} value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </Field>
            <Field label="To">
              <TextInput type="date" min={FIRST_DAY} max={today()} value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </Field>
          </div>
          <p role={problem ? "alert" : undefined} className={cn("text-sm leading-snug", problem ? "text-zs-err-t" : "text-zs-muted")}>
            {problem ?? "The activity chart and the “new in” figures follow these dates. Totals and the breakdowns show how things stand now."}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button variant="primary" disabled={problem !== null} onClick={() => apply(draft)}>Apply</Button>
            {custom ? <button type="button" onClick={() => { setOpen(false); onChange(null); }} className="min-h-9 text-sm font-medium text-zs-accent-t underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11">Back to the last 14 days</button> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
