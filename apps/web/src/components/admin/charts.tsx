"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "@/lib/utils";
import { formatCount } from "./format";

/**
 * Small, dependency-free charts, one style for every screen. Each series is drawn on its OWN scale (0 → its own peak), and
 * the labels at the left edge say so; the numbers are the series as the API returned them, never smoothed or extended.
 *
 * The area chart is a line over a soft area with a labelled axis: one point per day or month. The gauge is a share as a
 * half ring of blocks. The tick meter is a share as a row of thin ticks. The donut splits one total into its parts; the
 * list beside it is the same data in words and numbers.
 */

/** Room above the plot for the figure badge of the picked entry. */
const HEAD = 28;

export function sparkSummary(values: number[]): { peak: number; total: number; low: number; average: number } {
  const total = values.reduce((a, b) => a + b, 0);
  return { peak: Math.max(...values, 0), total, low: values.length ? Math.min(...values) : 0, average: values.length ? total / values.length : 0 };
}

/** "2026-10-31" → "Oct 31". The day is a UTC date, so it is read and written as one. */
export function dayLabel(day: string): string {
  const t = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }) : day;
}

/** "2026-03" → "Mar 2026". The month is a UTC month, so it is read and written as one. */
export function monthLabel(key: string): string {
  const t = Date.parse(`${key}-01T00:00:00Z`);
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }) : key;
}

/**
 * Reading a chart one entry at a time: the pointer, a finger or the arrow keys pick an entry (`pick` turns the pointer's
 * share of the plot's width into an index), a touch that lands outside the plot or Escape puts the pick away.
 * `overlay` is spread on the invisible layer that covers the plot. When the plot is wider than its window (a phone gives each
 * entry room to tap, and the plot slides sideways inside `scroller`), a finger drags the plot along and a tap picks; a mouse
 * still picks as it moves, and the arrow keys slide the picked entry into view.
 */
function usePicker(count: number, pick: (share: number) => number) {
  const plot = useRef<HTMLDivElement | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const last = count - 1;

  const marked = picked !== null;
  useEffect(() => {
    if (!marked) return;
    const away = (e: Event) => { if (!plot.current?.contains(e.target as Node)) setPicked(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [marked]);

  // the latest entries are the ones people open the chart for: start with the right end in view, and again when the entries change
  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollLeft = box.scrollWidth;
  }, [count]);

  const slides = () => { const box = scroller.current; return box !== null && box.scrollWidth > box.clientWidth + 1; };
  const near = (e: PointerEvent<HTMLDivElement>) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box || box.width === 0 || count === 0) return;
    setPicked(Math.min(last, Math.max(0, pick((e.clientX - box.left) / box.width))));
  };
  /** Slides the plot so that entry `i` is in view, with a little room on both sides. */
  const reveal = (i: number) => {
    const box = scroller.current;
    const area = plot.current?.getBoundingClientRect();
    if (!box || !area || last < 1) return;
    const view = box.getBoundingClientRect();
    const x = area.left - view.left + box.scrollLeft + (i / last) * area.width;
    if (x - 28 < box.scrollLeft) box.scrollLeft = Math.max(0, x - 28);
    else if (x + 28 > box.scrollLeft + box.clientWidth) box.scrollLeft = x + 28 - box.clientWidth;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    let next: number;
    if (e.key === "ArrowRight") next = picked === null ? 0 : Math.min(last, picked + 1);
    else if (e.key === "ArrowLeft") next = picked === null ? last : Math.max(0, picked - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    else if (e.key === "Escape") { setPicked(null); return; }
    else return;
    e.preventDefault();
    setPicked(next);
    reveal(next);
  };
  const touchSlides = (e: PointerEvent<HTMLDivElement>) => e.pointerType === "touch" && slides();
  const overlay = {
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => { if (!touchSlides(e)) near(e); },
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => { if (!touchSlides(e)) near(e); },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => { if (touchSlides(e)) near(e); },
    onPointerLeave: (e: PointerEvent<HTMLDivElement>) => { if (e.pointerType !== "touch") setPicked(null); },
    onPointerCancel: (e: PointerEvent<HTMLDivElement>) => { if (!touchSlides(e)) setPicked(null); },
    onKeyDown,
    onBlur: () => setPicked(null),
  };
  return { plot, scroller, picked, overlay };
}

/** The slope at each point of a monotone cubic (it never rises above or falls below a neighbouring value, so a line between two real values never overshoots either). */
function tangents(xs: number[], ys: number[]): number[] {
  const n = xs.length;
  const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
  const m = ys.map((_, i) => {
    if (i === 0) return d[0] ?? 0;
    if (i === n - 1) return d[n - 2] ?? 0;
    return d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  });
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const h = Math.hypot(a, b);
    if (h > 3) { m[i] = (3 * a * d[i]) / h; m[i + 1] = (3 * b * d[i]) / h; }
  }
  return m;
}

/** The path of the smooth curve through the points. */
function curve(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (n === 0) return "";
  if (n === 1) return `M${xs[0]} ${ys[0]}`;
  const m = tangents(xs, ys);
  let path = `M${xs[0]} ${ys[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const w = (xs[i + 1] - xs[i]) / 3;
    path += ` C${xs[i] + w} ${ys[i] + m[i] * w} ${xs[i + 1] - w} ${ys[i + 1] - m[i + 1] * w} ${xs[i + 1]} ${ys[i + 1]}`;
  }
  return path;
}

/** Points along the same curve, as a CSS polygon of percentages with the plot's two lower corners: the shape under the line. */
function underCurve(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (n < 2) return "";
  const m = tangents(xs, ys);
  const pts: string[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = xs[i + 1] - xs[i];
    for (let k = 0; k < 8; k++) {
      const t = k / 8;
      const t2 = t * t;
      const t3 = t2 * t;
      const y = (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * dx * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * dx * m[i + 1];
      pts.push(`${(xs[i] + t * dx).toFixed(2)}% ${y.toFixed(2)}%`);
    }
  }
  pts.push(`${xs[n - 1]}% ${ys[n - 1]}%`, "100% 100%", "0% 100%");
  return `polygon(${pts.join(",")})`;
}

/** A rounded-up top for a chart's axis and the step between its labelled lines (3 to 5 of them), so the highest value sits a little below the top, as on a printed chart. */
function niceScale(peak: number): { max: number; step: number } {
  if (!(peak > 0)) return { max: 1, step: 1 };
  const raw = peak / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  return { max: Math.ceil(peak / step - 1e-9) * step, step };
}

/**
 * A line with a soft glow over a violet area that fades downward (small squares in it), one point per entry of `values` (`days` holds each entry's key, "2026-10-31" or "2026-10" for months, and `labelOf` turns a key into its text; the pointer,
 * a finger or the arrow keys pick an entry). The axis tops out at a rounded-up value with a labelled line at each step; every entry has its label under
 * the line (fewer when there are many, and on a narrow screen). The picked entry, or the latest at rest, is a tall translucent pill
 * rising from the axis to a ring on the line, with its figure on a white badge above it. The line is smoothed between
 * real values only (see `curve`). With `fill`, in a column that is taller than the chart needs, the plot takes the spare height.
 */
export function AreaChart({
  values, days, label, unit = "day", format = formatCount, labelOf = unit === "month" ? monthLabel : dayLabel, tickOf, height = 200, fill = false,
}: {
  values: number[]; days: string[]; label: string; unit?: "day" | "hour" | "month"; format?: (n: number) => string;
  labelOf?: (key: string) => string; tickOf?: (key: string) => string; height?: number; fill?: boolean;
}) {
  const count = values.length;
  const last = count - 1;
  const { plot, scroller, picked, overlay } = usePicker(count, (share) => Math.round(share * last));
  const { peak, low } = sparkSummary(values);
  const { max, step } = niceScale(peak);
  const lines = peak > 0 ? Array.from({ length: Math.round(max / step) + 1 }, (_, k) => k * step) : [0];
  const at = count === 0 ? null : Math.min(last, picked ?? last);
  const xOf = (i: number) => (count > 1 ? (i / last) * 100 : 50);
  const xs = values.map((_, i) => xOf(i));
  const ys = values.map((v) => (peak > 0 ? 100 - (v / max) * 100 : 100));
  const line = curve(xs, ys);
  const side = (i: number) => (i === 0 ? "first" : i === last ? "last" : "mid");
  const place = (i: number) => (side(i) === "first" ? "" : side(i) === "last" ? "-translate-x-full" : "-translate-x-1/2");
  const tick = tickOf ?? labelOf;
  const fade = useId().replace(/[^a-zA-Z0-9]/g, "");
  // How many labels fit under the line: on a wide plot one in every `stepWide` entries (counting back from the latest), so a day or
  // a month each get one and 90 days show about every fifth. On a phone every entry has its own room (the plot slides), so each has one.
  const stepWide = Math.max(1, Math.ceil(count / 18));
  const reading = picked !== null && picked <= last ? `${days[picked] ? labelOf(days[picked]) : ""}: ${format(values[picked])} ${label.toLowerCase()}` : "";

  return (
    <div className={cn("flex gap-x-3", fill && "flex-1")}>
      <div aria-hidden="true" className="flex flex-col pt-3 text-xs tabular-nums text-zs-dim">
        <div className="relative flex-1">
          <span className="invisible block leading-4">{format(max)}</span>
          <div className="absolute inset-x-0 bottom-0" style={{ top: HEAD }}>
            {lines.map((v) => (
              <span key={v} className="absolute right-0 -translate-y-1/2 leading-4" style={{ top: `${100 - (peak > 0 ? (v / max) * 100 : 0)}%` }}>{v === 0 ? "0" : format(v)}</span>
            ))}
          </div>
        </div>
        <div className="mt-2 h-6" />
      </div>

      {/* The plot and the labels under it slide sideways together on a phone, where every entry gets its own room to tap (40px); from 640px up they fit the width. */}
      <div ref={scroller} className="zs-plot-scroll flex min-w-0 flex-1 flex-col overflow-x-auto">
        <div className="flex min-w-full flex-1 flex-col px-5 pt-3 max-sm:min-w-[max(100%,calc(var(--gaps)_*_40px_+_40px))]" style={{ "--gaps": Math.max(0, last) } as CSSProperties}>
          <div ref={plot} className="relative flex-1" style={{ minHeight: HEAD + height }}>
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0" style={{ top: HEAD }}>
              {lines.map((v) => <span key={v} className="absolute inset-x-0 border-t border-dashed border-zs-line" style={{ top: `${100 - (peak > 0 ? (v / max) * 100 : 0)}%` }} />)}
              {count > 1 ? <span className="zs-area-grid absolute inset-0" style={{ clipPath: underCurve(xs, ys) }} /> : null}
              {count > 0 ? (
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" focusable="false">
                  <defs>
                    <linearGradient id={fade} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" className="zs-area-top" />
                      <stop offset="1" className="zs-area-bottom" />
                    </linearGradient>
                  </defs>
                  {count > 1 ? <path d={`${line} L${xs[last]} 100 L${xs[0]} 100 Z`} className="zs-area-fill" style={{ fill: `url(#${fade})` }} /> : null}
                  <path d={line} fill="none" className="zs-area-line" vectorEffect="non-scaling-stroke" />
                </svg>
              ) : null}
              {at !== null ? (
                <>
                  <span className="zs-area-pill absolute bottom-0 w-[26px] -translate-x-1/2 rounded-full" style={{ left: `${xOf(at)}%`, height: `${100 - ys[at]}%`, minHeight: 4 }} />
                  <span className="zs-area-dot absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${xOf(at)}%`, top: `${ys[at]}%` }} />
                  <span
                    className={cn("absolute whitespace-nowrap rounded-full bg-zs-text px-2.5 py-0.5 text-xs font-medium tabular-nums text-zs-on-accent shadow-sm", place(at))}
                    style={{ left: `${xOf(at)}%`, top: `${ys[at]}%`, marginTop: -40 }}
                  >
                    {format(values[at])}
                  </span>
                </>
              ) : null}
            </div>

            <div
              role="group"
              tabIndex={0}
              aria-label={`${label}, ${unit} by ${unit}: ${count} ${unit}s, from a low of ${format(low)} to a peak of ${format(peak)}. Use the left and right arrow keys to read each ${unit}.`}
              className="zs-plot-touch absolute inset-y-0 -inset-x-5 cursor-crosshair rounded-lg"
              {...overlay}
            />
            <p className="sr-only" aria-live="polite" aria-atomic="true">{reading}</p>
          </div>

          <div aria-hidden="true" className="relative mt-2 h-6 text-xs text-zs-muted">
            {picked === null
              ? days.map((key, i) => (
                  <span
                    key={key}
                    className={cn("absolute top-0 -translate-x-1/2 whitespace-nowrap leading-6", (last - i) % stepWide !== 0 && "sm:hidden")}
                    style={{ left: `${xOf(i)}%` }}
                  >
                    {tick(key)}
                  </span>
                ))
              : <span className={cn("absolute top-0 whitespace-nowrap rounded-full bg-zs-text px-2.5 font-medium leading-6 text-zs-on-accent", place(picked))} style={{ left: `${xOf(picked)}%` }}>{days[picked] ? labelOf(days[picked]) : ""}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}

const GAUGE_SEGMENTS = 21;

/**
 * A share (0 to 100) as a half ring of short tapered blocks, lit from the left up to the share; the figure sits in the
 * middle. The blocks are drawn only: the label says the same in words, so the picture is hidden from assistive tech.
 */
export function ArcGauge({ pct, label, caption }: { pct: number; label: string; caption: string }) {
  const share = Math.max(0, Math.min(100, pct));
  const lit = share === 0 ? 0 : Math.max(1, Math.round((share / 100) * GAUGE_SEGMENTS));
  const R = 104;
  const r = 66;
  return (
    <div role="img" aria-label={`${label}: ${Math.round(share)}%. ${caption}`} className="relative mx-auto w-full max-w-[340px]">
      <svg viewBox="0 0 240 132" aria-hidden="true" focusable="false" className="block w-full">
        <g transform="translate(120 120)">
          {Array.from({ length: GAUGE_SEGMENTS }, (_, i) => {
            const angle = -90 + ((i + 0.5) * 180) / GAUGE_SEGMENTS;
            const on = i < lit;
            // blocks fade in as they climb: the first is softer, the last is the full accent
            const strength = on ? 0.45 + 0.55 * (lit > 1 ? i / (lit - 1) : 1) : 0;
            return (
              <path
                key={i}
                transform={`rotate(${angle})`}
                d={`M${-2.6} ${-r} L${2.6} ${-r} L${5.6} ${-R} L${-5.6} ${-R} Z`}
                strokeWidth={4}
                strokeLinejoin="round"
                style={on ? { fill: "rgb(var(--zs-violet))", stroke: "rgb(var(--zs-violet))", opacity: strength } : { fill: "rgb(var(--zs-text) / 0.1)", stroke: "rgb(var(--zs-text) / 0.1)" }}
              />
            );
          })}
        </g>
      </svg>
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 flex flex-col items-center">
        <span className="text-4xl font-medium leading-none tracking-tight tabular-nums text-zs-text">{Math.round(share)}%</span>
        <span className="mt-1.5 text-xs text-zs-muted">{caption}</span>
      </div>
    </div>
  );
}

/** A row of small square blocks, the first ones lit up to `pct` of the ten: a quiet progress mark for a card with a dark or coloured fill. */
export function SegStrip({ pct, count = 10, label }: { pct: number; count?: number; label: string }) {
  const lit = pct <= 0 ? 0 : Math.max(1, Math.round((Math.min(100, pct) / 100) * count));
  return (
    <div role="img" aria-label={label} className="flex gap-1.5">
      {Array.from({ length: count }, (_, i) => <span key={i} aria-hidden="true" className={cn("h-3 min-w-0 flex-1 rounded-[2px]", i < lit ? "bg-white" : "bg-white/25")} />)}
    </div>
  );
}

/** A share as a row of thin ticks, lit from the left up to `pct` (at least one tick when it is not zero): the one bar style every screen shares. */
export function TickMeter({ pct, color, className }: { pct: number; color: string; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("relative h-4", className)}>
      <span className="zs-ticks absolute inset-0" style={{ "--tick": "rgb(var(--zs-ctl-line) / 0.35)" } as CSSProperties} />
      <span className="zs-ticks absolute inset-y-0 left-0" style={{ "--tick": color, width: pct > 0 ? `max(3px, ${Math.min(100, pct)}%)` : 0 } as CSSProperties} />
    </div>
  );
}

/** A label and its count over a tick meter, lit up to the count's share of the largest one. */
export function TickRow({ label, value, max, color, display }: { label: string; value: number; max: number; color: string; display?: string }) {
  return (
    <li className="border-t border-zs-line py-3.5 first:border-t-0 first:pt-0 last:pb-0">
      <p className="flex justify-between gap-3 text-sm text-zs-muted">
        <span>{label}</span>
        <b className="shrink-0 whitespace-nowrap font-medium tabular-nums text-zs-text">{display ?? formatCount(value)}</b>
      </p>
      <TickMeter className="mt-2.5" pct={max > 0 ? (value / max) * 100 : 0} color={color} />
    </li>
  );
}

const SIZE = 176;
const CENTRE = SIZE / 2;
/** The ring's outer and inner radius. */
const OUTER = 84;
const INNER = 58;
/** The visible space between two parts, and how round the parts' corners are (both in the drawing's own units). */
const SPACE = 5;
const ROUND = 4;
const CIRC = 2 * Math.PI * ((OUTER + INNER) / 2);
/** The shortest a part is drawn along the ring's middle, so a very small part is still a visible mark (the list gives the real share). */
const MIN_ARC = SPACE + 2 * ROUND + 4;

/** A point at `radius` and `angle` (radians, 0 at the top, clockwise). */
const polar = (radius: number, angle: number) => `${(CENTRE + radius * Math.sin(angle)).toFixed(2)} ${(CENTRE - radius * Math.cos(angle)).toFixed(2)}`;

/**
 * One part of the ring as a path: a slice of the ring pulled in by half the space and by the corner radius all round. It is
 * drawn filled and stroked 2 x ROUND wide in its own colour with round joins, which hands the slice back its full size with
 * rounded corners and leaves the space between neighbours.
 */
function slice(from: number, to: number): string {
  const inset = SPACE / 2 + ROUND;
  const ro = OUTER - ROUND;
  const ri = INNER + ROUND;
  const o0 = from + inset / ro;
  const o1 = to - inset / ro;
  const i0 = from + inset / ri;
  const i1 = to - inset / ri;
  if (o1 <= o0 || i1 <= i0) return "";
  const big = o1 - o0 > Math.PI ? 1 : 0;
  return `M${polar(ro, o0)}A${ro} ${ro} 0 ${big} 1 ${polar(ro, o1)}L${polar(ri, i1)}A${ri} ${ri} 0 ${big} 0 ${polar(ri, i0)}Z`;
}

/**
 * One total split into its parts: a ring of rounded slices with the total in the middle, and beside it (or under it,
 * on a narrow card) a list with each part's colour, name, count and (on a wide card) share. Pointing at a slice or a list
 * row lights that part and puts its figure in the middle; the ring itself is hidden from assistive tech, because the
 * list says the same in words.
 */
export function DonutChart({ segments, label, caption, format = formatCount }: { segments: Array<{ name: string; n: number; color: string }>; label: string; caption: string; format?: (n: number) => string }) {
  const box = useRef<HTMLDivElement | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const total = segments.reduce((sum, s) => sum + s.n, 0);
  const share = (n: number) => (total <= 0 ? "" : n > 0 && n / total < 0.01 ? "<1%" : `${Math.round((n / total) * 100)}%`);

  const live = segments.map((s, i) => ({ s, i })).filter((x) => x.s.n > 0);
  // Parts that would be drawn shorter than MIN_ARC get MIN_ARC; the other parts give up that much, in proportion.
  const sizes = live.map(({ s }) => (s.n / total) * CIRC);
  const bigSum = sizes.reduce((sum, v) => sum + (v >= MIN_ARC ? v : 0), 0);
  const tinyN = sizes.filter((v) => v < MIN_ARC).length;
  const squeeze = tinyN > 0 && bigSum > 0 ? Math.max(0, CIRC - tinyN * MIN_ARC) / bigSum : 1;
  let run = 0;
  const arcs = live.map(({ s, i }, k) => {
    const whole = live.length === 1;
    const full = sizes[k] < MIN_ARC ? (bigSum > 0 ? MIN_ARC : sizes[k]) : sizes[k] * squeeze;
    const from = (run / CIRC) * 2 * Math.PI;
    run += full;
    const to = (run / CIRC) * 2 * Math.PI;
    return { i, s, whole, d: whole ? "" : slice(from, to) };
  });

  const marked = active !== null;
  useEffect(() => {
    if (!marked) return;
    const away = (e: Event) => { if (!box.current?.contains(e.target as Node)) setActive(null); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [marked]);

  const on = (i: number) => ({
    onPointerEnter: () => setActive(i),
    onPointerDown: () => setActive(i),
    onPointerLeave: (e: PointerEvent<Element>) => { if (e.pointerType !== "touch") setActive(null); },
  });
  const lit = active !== null ? segments[active] : null;
  const centre = format(lit ? lit.n : total);

  return (
    <div ref={box} className="zs-donut">
      <div className="zs-donut-ring relative flex-none">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true" focusable="false" className="block size-full">
          {arcs.map((a) => {
            const style = { opacity: active === null || active === a.i ? 1 : 0.3, transition: "opacity 150ms ease-out" };
            return a.whole ? (
              <circle key={a.i} cx={CENTRE} cy={CENTRE} r={(OUTER + INNER) / 2} fill="none" strokeWidth={OUTER - INNER} style={{ ...style, stroke: a.s.color }} {...on(a.i)} />
            ) : (
              <path key={a.i} d={a.d} strokeWidth={2 * ROUND} strokeLinejoin="round" style={{ ...style, fill: a.s.color, stroke: a.s.color }} {...on(a.i)} />
            );
          })}
        </svg>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
          {/* a long total steps down so it always sits inside the hole */}
          <span className={cn("font-normal leading-none tracking-[-0.02em] tabular-nums text-zs-text", centre.length > 8 ? "text-base" : centre.length > 6 ? "text-xl" : "text-[26px]")}>{centre}</span>
          <span className="mt-1.5 text-xs leading-tight text-zs-muted">{lit ? `${lit.name} · ${share(lit.n)}` : caption}</span>
        </div>
      </div>

      <ul aria-label={label} className="grid w-full min-w-0 gap-0.5">
        {segments.map((s, i) => (
          <li
            key={s.name}
            className={cn("flex min-w-0 items-center gap-3 rounded-lg px-2.5 py-2 transition-colors duration-150 ease-out motion-reduce:transition-none", active === i && "bg-zs-inset")}
            {...(s.n > 0 ? on(i) : {})}
          >
            <span aria-hidden="true" className="size-3 flex-none rounded-full" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 text-[13px] leading-tight text-zs-muted">{s.name}</span>
            <b className="text-[13px] font-medium tabular-nums text-zs-text">{format(s.n)}</b>
            <span className="zs-donut-share w-10 flex-none text-right text-xs tabular-nums text-zs-dim">{share(s.n)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
