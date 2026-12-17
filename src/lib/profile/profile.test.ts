import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, countLevelLearned, evaluateAchievements, longestRun, newlyEarned, type AchievementInput } from "./achievements";
import { buildProfileStats } from "./stats";

const empty: AchievementInput = {
  habits: [], transactions: [], debts: [], goals: [], diary: [],
  wordsLearned: 0, levelLearned: [0, 0, 0, 0, 0, 0], levelTotals: [200, 400, 600, 800, 924, 588], mindMaps: 0,
};
const earnedIds = (input: AchievementInput) => evaluateAchievements(input).filter((p) => p.earned).map((p) => p.def.id);
const days = (start: string, n: number) => Array.from({ length: n }, (_, i) => {
  const d = new Date(`${start}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10);
});

describe("achievement rules", () => {
  it("gives nothing to an account without records", () => {
    expect(earnedIds(empty)).toEqual([]);
  });

  it("first step: the first completed habit", () => {
    expect(earnedIds({ ...empty, habits: [{ completedDates: ["2026-05-01"] }] })).toEqual(["habit_first"]);
  });

  it("willpower needs 7 days in a row of one habit, not 7 scattered marks", () => {
    const scattered = { ...empty, habits: [{ completedDates: ["2026-05-01", "2026-05-03", "2026-05-05", "2026-05-07", "2026-05-09", "2026-05-11", "2026-05-13"] }] };
    expect(earnedIds(scattered)).not.toContain("streak_7");
    const split = { ...empty, habits: [{ completedDates: days("2026-05-01", 4) }, { completedDates: days("2026-05-05", 3) }] };
    expect(earnedIds(split)).not.toContain("streak_7");
    expect(earnedIds({ ...empty, habits: [{ completedDates: days("2026-04-28", 7) }] })).toContain("streak_7");
  });

  it("iron discipline needs 30 days in a row", () => {
    expect(earnedIds({ ...empty, habits: [{ completedDates: days("2026-03-01", 29) }] })).not.toContain("streak_30");
    expect(earnedIds({ ...empty, habits: [{ completedDates: days("2026-03-01", 30) }] })).toContain("streak_30");
    expect(longestRun([...days("2026-01-01", 3), ...days("2026-02-27", 4)])).toBe(4);
  });

  it("finance: first record, 7 different days, paid debt, reached goal", () => {
    const sameDay = { ...empty, transactions: Array.from({ length: 9 }, () => ({ date: "2026-05-01" })) };
    expect(earnedIds(sameDay)).toEqual(["tx_first"]);
    expect(earnedIds({ ...empty, transactions: days("2026-05-01", 7).map((date) => ({ date })) })).toContain("tx_days_7");
    const debts = { ...empty, debts: [{ totalAmount: 1000, paidAmount: 1000 }, { totalAmount: 500, paidAmount: 100 }] };
    expect(earnedIds(debts)).toEqual(["debt_first"]);
    expect(earnedIds({ ...empty, debts: [{ totalAmount: 1000, paidAmount: 1000 }] })).toEqual(["debt_first", "debt_all"]);
    expect(earnedIds({ ...empty, goals: [{ targetAmount: 100, savedAmount: 99 }] })).toEqual([]);
    expect(earnedIds({ ...empty, goals: [{ targetAmount: 100, savedAmount: 100 }] })).toEqual(["goal_first"]);
  });

  it("english: word counts and a finished level", () => {
    expect(earnedIds({ ...empty, wordsLearned: 99 })).toEqual(["word_first"]);
    expect(earnedIds({ ...empty, wordsLearned: 500 })).toEqual(["word_first", "words_100", "words_500"]);
    expect(earnedIds({ ...empty, wordsLearned: 199, levelLearned: [199, 0, 0, 0, 0, 0] })).not.toContain("english_level_1");
    expect(earnedIds({ ...empty, wordsLearned: 200, levelLearned: [200, 0, 0, 0, 0, 0] })).toContain("english_level_1");
  });

  it("a word listed in two levels counts toward both, so each level can be finished", () => {
    const bank = [{ en: "go", level: 1 }, { en: "run", level: 1 }, { en: "go", level: 2 }, { en: "fly", level: 2 }];
    const levelLearned = countLevelLearned(bank, new Set(["go", "run"]));
    expect(levelLearned).toEqual([2, 1, 0, 0, 0, 0]);
    const ids = earnedIds({ ...empty, wordsLearned: 2, levelLearned, levelTotals: [2, 2, 0, 0, 0, 0] });
    expect(ids).toContain("english_level_1");
    expect(ids).not.toContain("english_level_2");
  });

  it("tasks count only completed ones; notes and mind maps count once created", () => {
    const diary = [
      { entryType: "task", completed: true }, { entryType: "task", completed: false }, { entryType: "note", completed: false },
    ];
    expect(earnedIds({ ...empty, diary, mindMaps: 1 })).toEqual(["task_first", "note_first", "mindmap_first"]);
    const ten = { ...empty, diary: Array.from({ length: 10 }, () => ({ entryType: "task", completed: true })) };
    expect(earnedIds(ten)).toEqual(["task_first", "tasks_10"]);
  });

  it("never awards the same achievement twice", () => {
    const progress = evaluateAchievements({ ...empty, habits: [{ completedDates: ["2026-05-01"] }], transactions: [{ date: "2026-05-01" }] });
    expect(newlyEarned(progress, [])).toEqual(["habit_first", "tx_first"]);
    expect(newlyEarned(progress, ["habit_first"])).toEqual(["tx_first"]);
    expect(newlyEarned(progress, ["habit_first", "tx_first"])).toEqual([]);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
  });
});

describe("profile statistics", () => {
  const base = {
    today: "2026-05-20", tz: "UTC", transactions: [], debts: [], goals: [], diary: [], rawHabits: [], lessons: [],
    wordsLearned: 0, wordsTotal: 3512, levelLearned: [0, 0, 0], levelTotals: [10, 20, 30], mindMaps: 0,
  };

  it("shows the first vocabulary level with words left and the next unfinished lesson", () => {
    const lesson = (day_number: number, completed: boolean) => ({ completed, completed_at: null, level: "A2", created_at: "2026-05-01T00:00:00Z", day_number, title: `Lesson ${day_number}` });
    const s = buildProfileStats({ ...base, wordsLearned: 14, levelLearned: [10, 4, 0], lessons: [lesson(3, false), lesson(1, true), lesson(2, false)] });
    expect(s.english.wordLevel).toBe(2);
    expect([s.english.wordLevelLearned, s.english.wordLevelTotal]).toEqual([4, 20]);
    expect([s.english.lessonsDone, s.english.lessonsTotal]).toEqual([1, 3]);
    expect(s.english.currentLesson).toEqual({ day: 2, title: "Lesson 2" });
    expect(buildProfileStats(base).english.currentLesson).toBeNull();
    expect(buildProfileStats({ ...base, levelLearned: [10, 20, 30] }).english.wordLevel).toBe(3);
  });

  it("reports no data instead of invented numbers", () => {
    const s = buildProfileStats(base);
    expect(s.finance.hasData).toBe(false);
    expect(s.finance.goalsPercent).toBeNull();
    expect(s.habits.rate30).toBeNull();
    expect(s.tasks.percent).toBeNull();
    expect(s.activeDays30).toBe(0);
  });

  it("sums the current month per currency and keeps other months out", () => {
    const s = buildProfileStats({
      ...base,
      transactions: [
        { amount: 90000, type: "income", date: "2026-05-02", currency: "₽" },
        { amount: 22700, type: "expense", date: "2026-05-10", currency: "₽" },
        { amount: 50, type: "expense", date: "2026-05-11", currency: "$" },
        { amount: 777, type: "expense", date: "2026-04-30", currency: "₽" },
      ],
      goals: [{ targetAmount: 1000, savedAmount: 250 }],
      debts: [{ totalAmount: 800, paidAmount: 300 }],
    });
    expect(s.finance.month).toEqual([{ currency: "₽", income: 90000, expense: 22700 }, { currency: "$", income: 0, expense: 50 }]);
    expect(s.finance.goalsPercent).toBe(25);
    expect(s.finance.debtPaid).toBe(300);
    expect(s.finance.debtRemaining).toBe(500);
    expect(s.activeDays30).toBe(4);
  });

  it("counts tasks, notes and habit completion", () => {
    const s = buildProfileStats({
      ...base,
      diary: [
        { entryType: "task", completed: true, date: "2026-05-19T10:00:00Z" },
        { entryType: "task", completed: false, date: "2026-05-19T11:00:00Z" },
        { entryType: "task", completed: false, date: "2026-05-18T11:00:00Z" },
        { entryType: "task", completed: true, date: "2026-05-18T11:00:00Z" },
        { entryType: "note", completed: false, date: "2026-01-01T11:00:00Z" },
      ],
      rawHabits: [{ id: "h", schedule_type: "daily", weekdays: [], month_days: [], show_date: null, completed_dates: ["2026-05-18", "2026-05-19", "2026-05-20"], created_at: "2026-05-17T00:00:00Z" }],
    });
    expect(s.tasks).toEqual({ hasData: true, done: 2, active: 2, percent: 50 });
    expect(s.diary).toEqual({ notes: 1, entries: 5 });
    expect(s.habits.marks).toBe(3);
    expect(s.habits.streak).toBe(3);
    expect(s.habits.rate30).toBe(75); // 3 of the 4 days since the habit was created
  });
});
