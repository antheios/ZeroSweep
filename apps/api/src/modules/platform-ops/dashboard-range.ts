/**
 * The days the admin overview covers. With no dates it is what it always was: a 14-day series, and the last 7 days against the
 * 7 before them for the "new in 7 days" figures. With `from` and `to` (UTC calendar days, both included) the series is those
 * days, and the "new in" figures are those days against the same number of days just before them. A range cannot reach into the
 * future, run backwards, start before 2000 or be longer than MAX_RANGE_DAYS (the series is built from one row per record, so the
 * length is bounded). Totals ("how many exist now") never depend on the range.
 */
export const MAX_RANGE_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;
const FIRST_DAY = Date.UTC(2000, 0, 1);

export interface DashboardRange {
  /** The first and last day of the series, "2026-12-05". */
  from: string;
  to: string;
  /** Every day from `from` to `to`, oldest first. */
  days: string[];
  /** false for the default 14 days. */
  custom: boolean;
  /** How many days each "new in …" window is: 7 by default, otherwise the length of the range. */
  windowDays: number;
  /** `createdAt` filters: the series rows, this window and the window before it. */
  series: { gte: Date; lt?: Date };
  current: { gte: Date; lt?: Date };
  previous: { gte: Date; lt: Date };
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

function parseDay(value: string, name: string): number {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(value) ? Date.parse(`${value}T00:00:00Z`) : NaN;
  // a date that rolls over (2026-02-31) is not a date
  if (!Number.isFinite(t) || isoDay(new Date(t)) !== value) throw new RangeError(`${name} must be a real date written YYYY-MM-DD.`);
  return t;
}

export function resolveDashboardRange(from: string | undefined, to: string | undefined, now: Date): DashboardRange {
  if (!from && !to) {
    const days: string[] = [];
    for (let i = 13; i >= 0; i--) days.push(isoDay(new Date(now.getTime() - i * DAY_MS)));
    const since7 = new Date(now.getTime() - 7 * DAY_MS);
    const since14 = new Date(now.getTime() - 14 * DAY_MS);
    return {
      from: days[0], to: days[days.length - 1], days, custom: false, windowDays: 7,
      series: { gte: since14 }, current: { gte: since7 }, previous: { gte: since14, lt: since7 },
    };
  }
  if (!from || !to) throw new RangeError("Give both from and to, or neither.");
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
  return { from, to, days, custom: true, windowDays: count, series: { gte, lt }, current: { gte, lt }, previous: { gte: before, lt: gte } };
}
