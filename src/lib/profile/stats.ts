// Numbers shown on the profile. All of them are derived from the user's own
// records; a section without records reports "no data" instead of zeros made up.
import { addDays, tsToKey } from "@/lib/progress/period";
import { habitCompletion, habitStreaks, type RawHabit } from "@/lib/progress/stats";

export interface ProfileStatsInput {
  today: string; // YYYY-MM-DD in the user's timezone
  tz: string;
  transactions: { amount: number; type: string; date: string; currency: string }[];
  debts: { totalAmount: number; paidAmount: number }[];
  goals: { targetAmount: number; savedAmount: number }[];
  diary: { entryType: string; completed: boolean; date: string }[];
  rawHabits: RawHabit[];
  lessons: { completed: boolean; completed_at: string | null; level: string; created_at: string; day_number?: number; title?: string }[];
  wordsLearned: number;
  wordsTotal: number;
  /** Learned and total words per vocabulary level, index 0 = level 1. */
  levelLearned: number[];
  levelTotals: number[];
  mindMaps: number;
}

export interface MonthTotals { currency: string; income: number; expense: number }

export interface ProfileStats {
  finance: {
    hasData: boolean;
    /** Current calendar month, one row per currency, busiest first. */
    month: MonthTotals[];
    saved: number;
    goalsPercent: number | null;
    goalsDone: number;
    goalsTotal: number;
    debtPaid: number;
    debtRemaining: number;
    hasDebts: boolean;
  };
  habits: { hasData: boolean; marks: number; rate30: number | null; streak: number; bestStreak: number };
  english: {
    hasData: boolean;
    lessonsDone: number;
    lessonsTotal: number;
    words: number;
    wordsPercent: number | null;
    /** Level of the personal lesson plan, when one exists. */
    level: string | null;
    /** First vocabulary level (1-based) that still has words to learn. */
    wordLevel: number;
    wordLevelLearned: number;
    wordLevelTotal: number;
    /** Next lesson of the personal plan that is not completed yet. */
    currentLesson: { day: number; title: string } | null;
  };
  tasks: { hasData: boolean; done: number; active: number; percent: number | null };
  diary: { notes: number; entries: number };
  mindMaps: number;
  activeDays30: number;
}

const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : null);

export function buildProfileStats(i: ProfileStatsInput): ProfileStats {
  const monthPrefix = i.today.slice(0, 7);
  const last30 = { start: addDays(i.today, -29), end: i.today };

  // Finance
  const byCurrency = new Map<string, MonthTotals & { count: number }>();
  for (const tx of i.transactions) {
    if (!tx.date.startsWith(monthPrefix)) continue;
    if (tx.type !== "income" && tx.type !== "expense") continue;
    const row = byCurrency.get(tx.currency) ?? { currency: tx.currency, income: 0, expense: 0, count: 0 };
    if (tx.type === "income") row.income += tx.amount; else row.expense += tx.amount;
    row.count++;
    byCurrency.set(tx.currency, row);
  }
  const month = [...byCurrency.values()].sort((a, b) => b.count - a.count)
    .map(({ currency, income, expense }) => ({ currency, income: Math.round(income), expense: Math.round(expense) }));
  const saved = i.goals.reduce((s, g) => s + g.savedAmount, 0);
  const goalTarget = i.goals.reduce((s, g) => s + g.targetAmount, 0);
  const debtTotal = i.debts.reduce((s, d) => s + d.totalAmount, 0);
  const debtPaid = i.debts.reduce((s, d) => s + Math.min(d.paidAmount, d.totalAmount), 0);

  // Habits
  const completion = habitCompletion(i.rawHabits, last30, i.today, i.tz);
  const marks = i.rawHabits.reduce((s, h) => s + (Array.isArray(h.completed_dates) ? new Set(h.completed_dates as string[]).size : 0), 0);
  const streaks = habitStreaks(i.rawHabits, i.today);

  // English
  const lessonsDone = i.lessons.filter((l) => l.completed).length;
  const latestLesson = [...i.lessons].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
  const nextLesson = i.lessons
    .filter((l) => !l.completed && typeof l.day_number === "number")
    .sort((a, b) => a.day_number! - b.day_number!)[0];
  const openLevel = i.levelTotals.findIndex((total, idx) => (i.levelLearned[idx] ?? 0) < total);
  const levelIndex = openLevel === -1 ? Math.max(0, i.levelTotals.length - 1) : openLevel;

  // Tasks & diary
  const tasks = i.diary.filter((e) => e.entryType === "task");
  const done = tasks.filter((e) => e.completed).length;

  // Days with at least one record in the last 30 days
  const active = new Set<string>();
  const add = (key: string | null | undefined) => { if (key && key >= last30.start && key <= last30.end) active.add(key); };
  for (const tx of i.transactions) add(tx.date.slice(0, 10));
  for (const h of i.rawHabits) if (Array.isArray(h.completed_dates)) for (const d of h.completed_dates as string[]) add(String(d).slice(0, 10));
  for (const e of i.diary) add(tsToKey(e.date, i.tz));
  for (const l of i.lessons) if (l.completed && l.completed_at) add(tsToKey(l.completed_at, i.tz));

  return {
    finance: {
      hasData: i.transactions.length > 0 || i.goals.length > 0 || i.debts.length > 0,
      month,
      saved: Math.round(saved),
      goalsPercent: pct(Math.min(saved, goalTarget), goalTarget),
      goalsDone: i.goals.filter((g) => g.targetAmount > 0 && g.savedAmount >= g.targetAmount).length,
      goalsTotal: i.goals.length,
      debtPaid: Math.round(debtPaid),
      debtRemaining: Math.round(Math.max(0, debtTotal - debtPaid)),
      hasDebts: i.debts.length > 0,
    },
    habits: { hasData: i.rawHabits.length > 0, marks, rate30: completion.rate, streak: streaks.current, bestStreak: streaks.max },
    english: {
      hasData: i.wordsLearned > 0 || i.lessons.length > 0,
      lessonsDone,
      lessonsTotal: i.lessons.length,
      wordLevel: levelIndex + 1,
      wordLevelLearned: i.levelLearned[levelIndex] ?? 0,
      wordLevelTotal: i.levelTotals[levelIndex] ?? 0,
      currentLesson: nextLesson ? { day: nextLesson.day_number!, title: nextLesson.title ?? "" } : null,
      words: i.wordsLearned,
      wordsPercent: pct(i.wordsLearned, i.wordsTotal),
      level: latestLesson?.level ?? null,
    },
    tasks: { hasData: tasks.length > 0, done, active: tasks.length - done, percent: pct(done, tasks.length) },
    diary: { notes: i.diary.length - tasks.length, entries: i.diary.length },
    mindMaps: i.mindMaps,
    activeDays30: active.size,
  };
}
