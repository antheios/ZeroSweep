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
