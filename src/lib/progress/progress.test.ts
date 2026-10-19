import { describe, it, expect } from "vitest";
import { getPeriodRanges, lengthDays, tsToKey, getBuckets } from "./period";
import { computeStats, habitStreaks, type ProgressRaw, type RawHabit } from "./stats";
import { pickBackground, DEFAULT_BG_PREFS } from "./backgrounds";

const emptyRaw = (over: Partial<ProgressRaw> = {}): ProgressRaw => ({
  tz: "UTC", transactions: [], goals: [], debts: [], events: [], habits: [], diary: [], lessons: [], words: [], ...over,
});

const habit = (over: Partial<RawHabit>): RawHabit => ({
  id: "h1", schedule_type: "daily", weekdays: [], month_days: [], show_date: null,
  completed_dates: [], created_at: "2026-01-01T08:00:00Z", ...over,
});

describe("period ranges", () => {
  // 2026-10-19 is a Monday
  it("week starts on Monday and compares to the same weekdays of last week", () => {
    const r = getPeriodRanges("week", "2026-10-21");
    expect(r.current).toEqual({ start: "2026-10-19", end: "2026-10-21" });
    expect(r.previous).toEqual({ start: "2026-10-12", end: "2026-10-14" });
  });

  it("month-to-date compares to the same days of the previous month", () => {
    const r = getPeriodRanges("month", "2026-10-19");
    expect(r.current).toEqual({ start: "2026-10-01", end: "2026-10-19" });
    expect(r.previous).toEqual({ start: "2026-09-01", end: "2026-09-19" });
  });

  it("previous full month is capped at that month's last day", () => {
    const r = getPeriodRanges("month", "2026-03-31", -0);
    expect(r.previous).toEqual({ start: "2026-02-01", end: "2026-02-28" });
  });

  it("year-to-date compares to the same span of the previous year", () => {
    const r = getPeriodRanges("year", "2026-10-19");
    expect(r.current).toEqual({ start: "2026-01-01", end: "2026-10-19" });
    expect(r.previous).toEqual({ start: "2025-01-01", end: "2025-10-19" });
  });

  it("custom range compares to the same number of days right before it", () => {
    const r = getPeriodRanges("custom", "2026-10-19", 0, { start: "2026-10-05", end: "2026-10-14" });
    expect(lengthDays(r.current)).toBe(10);
    expect(r.previous).toEqual({ start: "2026-09-25", end: "2026-10-04" });
  });

  it("custom range never extends past today", () => {
    const r = getPeriodRanges("custom", "2026-10-19", 0, { start: "2026-10-10", end: "2026-10-30" });
    expect(r.current.end).toBe("2026-10-19");
  });

  it("navigating back a month gives the full previous month", () => {
    const r = getPeriodRanges("month", "2026-10-19", -1);
    expect(r.current).toEqual({ start: "2026-09-01", end: "2026-09-30" });
  });
});

describe("timezone day boundaries", () => {
  it("assigns a timestamp to the user's local day", () => {
    expect(tsToKey("2026-10-18T22:30:00Z", "Europe/Moscow")).toBe("2026-10-19");
    expect(tsToKey("2026-10-18T22:30:00Z", "UTC")).toBe("2026-10-18");
  });
});

describe("chart buckets", () => {
  it("uses days for a week, weeks for a quarter and months for a year", () => {
    expect(getBuckets({ start: "2026-10-13", end: "2026-10-19" })).toHaveLength(7);
    expect(getBuckets({ start: "2026-07-01", end: "2026-09-29" })[0].granularity).toBe("week");
    expect(getBuckets({ start: "2026-01-01", end: "2026-12-31" })).toHaveLength(12);
  });
});

describe("habit stats", () => {
  const range = { start: "2026-10-13", end: "2026-10-19" };

  it("rate counts completions only on scheduled days", () => {
    // weekly on Monday(1) and Wednesday(3): scheduled 14 Oct (Wed) and 19 Oct (Mon) in range
    const raw = emptyRaw({ habits: [habit({ schedule_type: "weekly", weekdays: [1, 3], completed_dates: ["2026-10-14"] })] });
    const s = computeStats(raw, range, "2026-10-19");
    expect(s.habits.planned).toBe(2);
    expect(s.habits.doneScheduled).toBe(1);
    expect(s.habits.rate).toBe(50);
  });

  it("duplicate marks for the same day are counted once", () => {
    const raw = emptyRaw({ habits: [habit({ completed_dates: ["2026-10-15", "2026-10-15"] })] });
    expect(computeStats(raw, range, "2026-10-19").habits.marks).toBe(1);
  });

  it("days before the habit was created are not planned", () => {
    const raw = emptyRaw({ habits: [habit({ created_at: "2026-10-18T09:00:00Z" })] });
    expect(computeStats(raw, range, "2026-10-19").habits.planned).toBe(2);
  });

  it("streak continues from yesterday when today is not marked yet", () => {
    const h = habit({ completed_dates: ["2026-10-10", "2026-10-16", "2026-10-17", "2026-10-18"] });
    expect(habitStreaks([h], "2026-10-19")).toEqual({ current: 3, max: 3 });
  });
});

describe("finance stats", () => {
  it("keeps currencies separate and uses the entered date", () => {
    const raw = emptyRaw({
      transactions: [
        { amount: 1000, type: "income", currency: "₽", created_at: "2026-10-15T00:00:00+00:00" },
        { amount: 300, type: "expense", currency: "₽", created_at: "2026-10-16T10:00:00+00:00" },
        { amount: 50, type: "expense", currency: "$", created_at: "2026-10-16T10:00:00+00:00" },
        { amount: 999, type: "income", currency: "₽", created_at: "2026-10-12T00:00:00+00:00" },
      ],
    });
    const s = computeStats(raw, { start: "2026-10-13", end: "2026-10-19" }, "2026-10-19");
    const rub = s.finance.byCurrency.find((c) => c.currency === "₽")!;
    const usd = s.finance.byCurrency.find((c) => c.currency === "$")!;
    expect(rub).toMatchObject({ income: 1000, expense: 300, net: 700 });
    expect(usd).toMatchObject({ income: 0, expense: 50, net: -50 });
  });

  it("savings change only counts contributions inside the period", () => {
    const raw = emptyRaw({
      goals: [{ id: "g1", target_amount: 1000, current_amount: 600, is_completed: false, created_at: "2026-09-01T00:00:00Z", completed_at: null }],
      events: [
        { kind: "goal_contribution", ref_id: "g1", amount: 400, created_at: "2026-09-10T00:00:00Z" },
        { kind: "goal_contribution", ref_id: "g1", amount: 200, created_at: "2026-10-15T00:00:00Z" },
      ],
    });
    const s = computeStats(raw, { start: "2026-10-13", end: "2026-10-19" }, "2026-10-19");
    expect(s.finance.savingsTotal).toBe(600);
    expect(s.finance.savingsChange).toBe(200);
  });

  it("savings change is unknown when the payment log is unavailable", () => {
    const raw = emptyRaw({
      events: null,
      goals: [{ id: "g1", target_amount: 1000, current_amount: 600, is_completed: false, created_at: "2026-09-01T00:00:00Z" }],
    });
    expect(computeStats(raw, { start: "2026-10-13", end: "2026-10-19" }, "2026-10-19").finance.savingsChange).toBeNull();
  });
});

describe("goal and task stats", () => {
  it("goals completed in a period use the completion date", () => {
    const raw = emptyRaw({
      goals: [
        { id: "a", target_amount: 100, current_amount: 100, is_completed: true, created_at: "2026-01-01T00:00:00Z", completed_at: "2026-10-15T00:00:00Z" },
        { id: "b", target_amount: 100, current_amount: 100, is_completed: true, created_at: "2026-01-01T00:00:00Z", completed_at: "2026-08-01T00:00:00Z" },
        { id: "c", target_amount: 100, current_amount: 10, is_completed: false, created_at: "2026-01-01T00:00:00Z", completed_at: null },
      ],
    });
    const s = computeStats(raw, { start: "2026-10-13", end: "2026-10-19" }, "2026-10-19");
    expect(s.goals).toMatchObject({ total: 3, done: 2, inProgress: 1, completedInPeriod: 1 });
  });

  it("tasks completed use the completion date, not the creation date", () => {
    const raw = emptyRaw({
      diary: [
        { entry_type: "task", completed: true, created_at: "2026-09-01T00:00:00Z", completed_at: "2026-10-16T00:00:00Z" },
        { entry_type: "task", completed: true, created_at: "2026-10-14T00:00:00Z", completed_at: "2026-10-01T00:00:00Z" },
      ],
    });
    const s = computeStats(raw, { start: "2026-10-13", end: "2026-10-19" }, "2026-10-19");
    expect(s.tasks.completed).toBe(1);
    expect(s.tasks.created).toBe(1);
  });
});

describe("background choice", () => {
  it("fixed mode always returns the chosen background", () => {
    expect(pickBackground({ ...DEFAULT_BG_PREFS, mode: "fixed", fixedId: "starry-sky" }, "starry-sky")).toBe("starry-sky");
  });

  it("favorites mode picks only from favorites", () => {
    const prefs = { ...DEFAULT_BG_PREFS, mode: "favorites" as const, favorites: ["night-city", "golden-hour"] };
    for (let i = 0; i < 10; i++) expect(prefs.favorites).toContain(pickBackground(prefs, null, () => i / 10));
  });

  it("random mode does not repeat the previous background", () => {
    for (let i = 0; i < 10; i++) expect(pickBackground(DEFAULT_BG_PREFS, "night-city", () => i / 10)).not.toBe("night-city");
  });
});
