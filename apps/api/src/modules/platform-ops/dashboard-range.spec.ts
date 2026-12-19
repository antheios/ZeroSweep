import { MAX_RANGE_DAYS, resolveDashboardRange } from "./dashboard-range";

const now = new Date("2026-12-18T10:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

describe("resolveDashboardRange", () => {
  it("is the last 14 days, 7 against 7, when no dates are given (the way it always was)", () => {
    for (const r of [resolveDashboardRange(undefined, undefined, now), resolveDashboardRange("", "", now)]) {
      expect(r.custom).toBe(false);
      expect(r.days).toHaveLength(14);
      expect(r.days[0]).toBe("2026-12-05");
      expect(r.days[13]).toBe("2026-12-18");
      expect(r.windowDays).toBe(7);
      expect(r.series).toEqual({ gte: new Date(now.getTime() - 14 * DAY) });
      expect(r.current).toEqual({ gte: new Date(now.getTime() - 7 * DAY) });
      expect(r.previous).toEqual({ gte: new Date(now.getTime() - 14 * DAY), lt: new Date(now.getTime() - 7 * DAY) });
    }
  });

  it("covers every day from `from` to `to`, both included, and compares with the same number of days before", () => {
    const r = resolveDashboardRange("2026-12-01", "2026-12-10", now);
    expect(r.custom).toBe(true);
    expect(r.days).toHaveLength(10);
    expect(r.days[0]).toBe("2026-12-01");
    expect(r.days[9]).toBe("2026-12-10");
    expect(r.windowDays).toBe(10);
    expect(r.series).toEqual({ gte: new Date("2026-12-01T00:00:00Z"), lt: new Date("2026-12-11T00:00:00Z") });
    expect(r.current).toEqual(r.series);
    expect(r.previous).toEqual({ gte: new Date("2026-11-21T00:00:00Z"), lt: new Date("2026-12-01T00:00:00Z") });
  });

  it("allows one day, today, and a range that crosses a month and a year", () => {
    expect(resolveDashboardRange("2026-12-18", "2026-12-18", now).days).toEqual(["2026-12-18"]);
    const r = resolveDashboardRange("2025-12-30", "2026-01-02", now);
    expect(r.days).toEqual(["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02"]);
  });

  it(`allows ${MAX_RANGE_DAYS} days and no more`, () => {
    expect(resolveDashboardRange("2026-09-20", "2026-12-18", now).days).toHaveLength(MAX_RANGE_DAYS);
    expect(() => resolveDashboardRange("2026-09-19", "2026-12-18", now)).toThrow("at most 90");
  });

  it("refuses what is not a range", () => {
    expect(() => resolveDashboardRange("2026-12-01", undefined, now)).toThrow("both");
    expect(() => resolveDashboardRange(undefined, "2026-12-01", now)).toThrow("both");
    expect(() => resolveDashboardRange("12/01/2026", "2026-12-10", now)).toThrow("YYYY-MM-DD");
    expect(() => resolveDashboardRange("2026-02-31", "2026-03-05", now)).toThrow("real date");
    expect(() => resolveDashboardRange("2026-12-10", "2026-12-01", now)).toThrow("after");
    expect(() => resolveDashboardRange("2026-12-10", "2026-12-19", now)).toThrow("future");
    expect(() => resolveDashboardRange("1999-12-31", "2000-01-02", now)).toThrow("2000");
  });
});

describe("resolveDashboardRange with times", () => {
  const T = (iso: string) => new Date(iso);

  it("gives one point per hour up to 48 hours, starting at `from` (not on the clock hour)", () => {
    const r = resolveDashboardRange("2026-12-17T10:30:00.000Z", "2026-12-18T09:30:00.000Z", now);
    expect(r.custom).toBe(true);
    expect(r.step).toBe("hour");
    expect(r.days).toHaveLength(23);
    expect(r.days[0]).toBe("2026-12-17T10:30:00.000Z");
    expect(r.days[22]).toBe("2026-12-18T08:30:00.000Z");
    expect(r.series).toEqual({ gte: T("2026-12-17T10:30:00Z"), lt: T("2026-12-18T09:30:00Z") });
    expect(r.windowMs).toBe(23 * 60 * 60 * 1000);
    expect(r.windowDays).toBe(1);
    // the same length of time just before it
    expect(r.previous).toEqual({ gte: T("2026-12-16T11:30:00Z"), lt: T("2026-12-17T10:30:00Z") });
  });

  it("gives one point per 24 hours beyond 48 hours, the last one shorter", () => {
    // 2026-12-05 05:30 UTC is midnight on the 5th in India; a span that ends at 10:00 on the 18th has a short last day
    const r = resolveDashboardRange("2026-12-05T18:30:00Z", "2026-12-18T10:00:00Z", now);
    expect(r.step).toBe("day");
    expect(r.days).toHaveLength(13);
    expect(r.days[0]).toBe("2026-12-05T18:30:00.000Z");
    expect(r.days[1]).toBe("2026-12-06T18:30:00.000Z");
    expect(r.days[12]).toBe("2026-12-17T18:30:00.000Z");
    expect(r.to).toBe("2026-12-18T10:00:00.000Z");
  });

  it("uses exactly 48 hours as hourly and a minute more as daily", () => {
    expect(resolveDashboardRange("2026-12-16T10:00:00Z", "2026-12-18T10:00:00Z", now).days).toHaveLength(48);
    const r = resolveDashboardRange("2026-12-16T09:59:00Z", "2026-12-18T10:00:00Z", now);
    expect(r.step).toBe("day");
    expect(r.days).toHaveLength(3);
  });

  it("puts a row at the point it falls in, `from` included and `to` not", () => {
    const r = resolveDashboardRange("2026-12-18T06:00:00Z", "2026-12-18T09:00:00Z", now);
    expect(r.days).toHaveLength(3);
    expect(r.bucketOf(T("2026-12-18T05:59:59.999Z"))).toBe(-1);
    expect(r.bucketOf(T("2026-12-18T06:00:00Z"))).toBe(0);
    expect(r.bucketOf(T("2026-12-18T06:59:59.999Z"))).toBe(0);
    expect(r.bucketOf(T("2026-12-18T07:00:00Z"))).toBe(1);
    expect(r.bucketOf(T("2026-12-18T08:59:59.999Z"))).toBe(2);
    expect(r.bucketOf(T("2026-12-18T09:00:00Z"))).toBe(-1);
  });

  it("takes a `to` a few minutes ahead as now (clocks differ), and refuses one further ahead", () => {
    const r = resolveDashboardRange("2026-12-17T10:00:00Z", "2026-12-18T10:03:00Z", now);
    expect(r.to).toBe(now.toISOString());
    expect(() => resolveDashboardRange("2026-12-17T10:00:00Z", "2026-12-18T10:06:00Z", now)).toThrow("future");
  });

  it("accepts seconds and milliseconds, and exactly 90 days but not more", () => {
    expect(resolveDashboardRange("2026-12-17T10:00:00.250Z", "2026-12-18T09:00:00Z", now).days[0]).toBe("2026-12-17T10:00:00.250Z");
    expect(resolveDashboardRange("2026-09-19T10:00:00Z", "2026-12-18T10:00:00Z", now).days).toHaveLength(90);
    expect(() => resolveDashboardRange("2026-09-19T09:59:00Z", "2026-12-18T10:00:00Z", now)).toThrow("at most 90");
  });

  it("refuses what is not a time range", () => {
    expect(() => resolveDashboardRange("2026-12-17T10:00:00Z", "2026-12-18", now)).toThrow("both be days");
    expect(() => resolveDashboardRange("2026-12-17", "2026-12-18T09:00:00Z", now)).toThrow("both be days");
    expect(() => resolveDashboardRange("2026-12-17T10:00:00", "2026-12-18T09:00:00Z", now)).toThrow("real time");
    expect(() => resolveDashboardRange("2026-12-17T10:00:00+05:30", "2026-12-18T09:00:00Z", now)).toThrow("real time");
    expect(() => resolveDashboardRange("2026-02-31T10:00:00Z", "2026-03-05T09:00:00Z", now)).toThrow("real time");
    expect(() => resolveDashboardRange("2026-12-17T25:00:00Z", "2026-12-18T09:00:00Z", now)).toThrow("real time");
    expect(() => resolveDashboardRange("2026-12-18T09:00:00Z", "2026-12-18T09:00:00Z", now)).toThrow("before");
    expect(() => resolveDashboardRange("2026-12-18T09:00:00Z", "2026-12-18T08:00:00Z", now)).toThrow("before");
    expect(() => resolveDashboardRange("2026-12-18T08:30:00Z", "2026-12-18T09:20:00Z", now)).toThrow("at least 1 hour");
    expect(() => resolveDashboardRange("1999-12-31T23:00:00Z", "2000-01-02T00:00:00Z", now)).toThrow("2000");
  });
});
