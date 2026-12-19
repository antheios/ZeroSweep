/**
 * The span the admin overview covers. With no dates it is what it always was: a 14-day series, and the last 7 days against the
 * 7 before them for the "new in 7 days" figures.
 *
 * `from` and `to` pick the span in one of two ways (both in the same way, never one of each):
 *  - UTC calendar days, "2026-12-05": both days included, one point per day;
 *  - instants, "2026-12-05T11:30:00.000Z" (any ISO time ending in Z): `from` included, `to` not. Up to 48 hours the series has one
 *    point per hour, longer spans one point per 24 hours, and the points start at `from` (not on the clock hour or at midnight), so
 *    they fall where the caller's own day or hour starts in any time zone. The last point can be shorter than the others.
 * The "new in" figures are the span against the same length of time just before it. A span cannot reach into the future (an
 * instant up to 5 minutes ahead is taken as now, for clocks that differ), run backwards, start before 2000, be shorter than an
 * hour (instants) or be longer than MAX_RANGE_DAYS (the series is built from one row per record, so the length is bounded).
 * Totals ("how many exist now") never depend on the range.
 */
export const MAX_RANGE_DAYS = 90;
export const MIN_RANGE_MS = 60 * 60 * 1000;
/** Up to this many hours a span gets hourly points. */
export const HOURLY_UP_TO_HOURS = 48;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const FIRST_DAY = Date.UTC(2000, 0, 1);
const CLOCK_SLACK_MS = 5 * 60 * 1000;

export interface DashboardRange {
  /** The span: "2026-12-05" and "2026-12-18" for days, ISO instants for times. */
  from: string;
  to: string;
  /** The start of every point of the series, oldest first: a day ("2026-12-05") or an instant. */
  days: string[];
  /** What one point covers. */
  step: "day" | "hour";
  /** false for the default 14 days. */
  custom: boolean;
  /** How many days each "new in …" window is (7 by default, otherwise the length of the span, at least 1). */
  windowDays: number;
  /** How long each "new in …" window is, in milliseconds. */
  windowMs: number;
  /** `createdAt` filters: the series rows, this window and the window before it. */
  series: { gte: Date; lt?: Date };
  current: { gte: Date; lt?: Date };
  previous: { gte: Date; lt: Date };
  /** Which point of `days` a row made at `at` belongs to, or -1 when it is outside the series. */
  bucketOf: (at: Date) => number;
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function parseDay(value: string, name: string): number {
  const t = DAY.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN;
  // a date that rolls over (2026-02-31) is not a date
  if (!Number.isFinite(t) || isoDay(new Date(t)) !== value) throw new RangeError(`${name} must be a real date written YYYY-MM-DD.`);
  return t;
}

function parseInstant(value: string, name: string): number {
  const t = INSTANT.test(value) ? Date.parse(value) : NaN;
  // 2026-02-31T10:00Z rolls over: the day part must survive the round trip
  if (!Number.isFinite(t) || isoDay(new Date(t)) !== value.slice(0, 10)) throw new RangeError(`${name} must be a real time written like 2026-12-05T11:30:00Z.`);
  return t;
}

export function resolveDashboardRange(from: string | undefined, to: string | undefined, now: Date): DashboardRange {
  if (!from && !to) {
    const days: string[] = [];
    for (let i = 13; i >= 0; i--) days.push(isoDay(new Date(now.getTime() - i * DAY_MS)));
    const since7 = new Date(now.getTime() - 7 * DAY_MS);
    const since14 = new Date(now.getTime() - 14 * DAY_MS);
    const index = new Map(days.map((d, i) => [d, i]));
    return {
      from: days[0], to: days[days.length - 1], days, step: "day", custom: false, windowDays: 7, windowMs: 7 * DAY_MS,
      series: { gte: since14 }, current: { gte: since7 }, previous: { gte: since14, lt: since7 },
      bucketOf: (at) => index.get(isoDay(at)) ?? -1,
    };
  }
  if (!from || !to) throw new RangeError("Give both from and to, or neither.");
  const kind = (v: string) => (DAY.test(v) ? "day" : INSTANT.test(v) ? "time" : null);
  const a = kind(from);
  const b = kind(to);
  if (a && b && a !== b) throw new RangeError("from and to must both be days (2026-12-05) or both be times (2026-12-05T11:30:00Z).");
  // a value that is neither is reported by the parser of whichever kind the other one is
  return a === "time" || b === "time" ? instantRange(from, to, now) : dayRange(from, to, now);
}

function dayRange(from: string, to: string, now: Date): DashboardRange {
  const start = parseDay(from, "from");
  const last = parseDay(to, "to");
  if (start < FIRST_DAY) throw new RangeError("from cannot be before 2000-01-01.");
  if (last > parseDay(isoDay(now), "today")) throw new RangeError("to cannot be in the future.");
  if (start > last) throw new RangeError("from cannot be after to.");
  const count = Math.round((last - start) / DAY_MS) + 1;
  if (count > MAX_RANGE_DAYS) throw new RangeError(`A range can cover at most ${MAX_RANGE_DAYS} days.`);
  const days = Array.from({ length: count }, (_, i) => isoDay(new Date(start + i * DAY_MS)));
  const gte = new Date(start);
  const lt = new Date(last + DAY_MS);
  const before = new Date(start - count * DAY_MS);
  const index = new Map(days.map((d, i) => [d, i]));
  return {
    from, to, days, step: "day", custom: true, windowDays: count, windowMs: count * DAY_MS,
    series: { gte, lt }, current: { gte, lt }, previous: { gte: before, lt: gte },
    bucketOf: (at) => index.get(isoDay(at)) ?? -1,
  };
}

function instantRange(from: string, to: string, now: Date): DashboardRange {
  const start = parseInstant(from, "from");
  let end = parseInstant(to, "to");
  if (start < FIRST_DAY) throw new RangeError("from cannot be before 2000-01-01.");
  if (end > now.getTime()) {
    if (end - now.getTime() > CLOCK_SLACK_MS) throw new RangeError("to cannot be in the future.");
    end = now.getTime();
  }
  if (start >= end) throw new RangeError("from must be before to.");
  const span = end - start;
  if (span < MIN_RANGE_MS) throw new RangeError("A range must cover at least 1 hour.");
  if (span > MAX_RANGE_DAYS * DAY_MS) throw new RangeError(`A range can cover at most ${MAX_RANGE_DAYS} days.`);
  const step = span <= HOURLY_UP_TO_HOURS * HOUR_MS ? "hour" : "day";
  const stepMs = step === "hour" ? HOUR_MS : DAY_MS;
  const count = Math.ceil(span / stepMs);
  const days = Array.from({ length: count }, (_, i) => new Date(start + i * stepMs).toISOString());
  const gte = new Date(start);
  const lt = new Date(end);
  return {
    from: gte.toISOString(), to: lt.toISOString(), days, step, custom: true,
    windowDays: Math.max(1, Math.round(span / DAY_MS)), windowMs: span,
    series: { gte, lt }, current: { gte, lt }, previous: { gte: new Date(start - span), lt: gte },
    bucketOf: (at) => {
      const t = at.getTime();
      return t < start || t >= end ? -1 : Math.floor((t - start) / stepMs);
    },
  };
}
