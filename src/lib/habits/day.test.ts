import { describe, expect, it } from "vitest";
import { dayProgress, isHabitScheduledOn, markStreaks, recentDays, type DayHabit } from "./day";

const habit = (patch: Partial<DayHabit>): DayHabit => ({ completedDates: [], scheduleType: "daily", weekdays: [], monthDays: [], ...patch });

describe("habit dashboard numbers", () => {
  // 2026-05-20 is a Wednesday
  it("plans a habit only on the days of its schedule", () => {
    expect(isHabitScheduledOn(habit({}), "2026-05-20")).toBe(true);
    expect(isHabitScheduledOn(habit({ scheduleType: "weekly", weekdays: [3] }), "2026-05-20")).toBe(true);
    expect(isHabitScheduledOn(habit({ scheduleType: "weekly", weekdays: [1, 5] }), "2026-05-20")).toBe(false);
    expect(isHabitScheduledOn(habit({ scheduleType: "monthly", monthDays: [20] }), "2026-05-20")).toBe(true);
    expect(isHabitScheduledOn(habit({ scheduleType: "monthly", monthDays: [1] }), "2026-05-20")).toBe(false);
    expect(isHabitScheduledOn(habit({ scheduleType: "once", showDate: "2026-05-20" }), "2026-05-20")).toBe(true);
    expect(isHabitScheduledOn(habit({ scheduleType: "once", showDate: "2026-05-19" }), "2026-05-20")).toBe(false);
  });

  it("counts done and remaining among the habits planned for the day", () => {
    const habits = [
      habit({ completedDates: ["2026-05-20"] }),
      habit({}),
      habit({ scheduleType: "weekly", weekdays: [3], completedDates: ["2026-05-20"] }),
      habit({ scheduleType: "weekly", weekdays: [1], completedDates: ["2026-05-20"] }), // not planned on Wednesday
      habit({ scheduleType: "once", showDate: "2026-05-20", completedDates: ["2026-05-20"] }),
    ];
    expect(dayProgress(habits, "2026-05-20")).toEqual({ date: "2026-05-20", total: 4, done: 3, remaining: 1, percent: 75 });
  });

  it("reports no percent for a day without planned habits", () => {
    expect(dayProgress([], "2026-05-20").percent).toBeNull();
  });

  it("lists the last seven days ending today", () => {
    const week = recentDays([habit({ completedDates: ["2026-05-14", "2026-05-20"] })], "2026-05-20");
    expect(week.map((d) => d.date)).toEqual(["2026-05-14", "2026-05-15", "2026-05-16", "2026-05-17", "2026-05-18", "2026-05-19", "2026-05-20"]);
    expect(week.map((d) => d.percent)).toEqual([100, 0, 0, 0, 0, 0, 100]);
  });

  it("keeps the current streak until a full day is missed and remembers the best one", () => {
    const habits = [habit({ completedDates: ["2026-05-10", "2026-05-11", "2026-05-12", "2026-05-13", "2026-05-18", "2026-05-19"] })];
    expect(markStreaks(habits, "2026-05-20")).toEqual({ current: 2, best: 4 });
    expect(markStreaks(habits, "2026-05-21")).toEqual({ current: 0, best: 4 });
    expect(markStreaks([], "2026-05-20")).toEqual({ current: 0, best: 0 });
  });
});
