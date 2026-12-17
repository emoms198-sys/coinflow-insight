// Pure calculations for the "My progress" screen. Everything is derived from
// the user's existing records; nothing here is stored separately.
import {
  type DateRange,
  type Bucket,
  addDays,
  dayOfWeek,
  getBuckets,
  inRange,
  minKey,
  parseKey,
  tsToKey,
} from "./period";

export interface RawTransaction { amount: number; type: string; currency: string | null; created_at: string; category?: string | null }
export interface RawGoal { id: string; target_amount: number; current_amount: number; is_completed: boolean; created_at: string; completed_at?: string | null }
export interface RawDebt { id: string; total_amount: number | null; amount: number | null; paid_amount: number | null; created_at: string }
export interface RawEvent { kind: string; ref_id: string; amount: number; created_at: string }
export interface RawHabit { id: string; schedule_type: string | null; weekdays: unknown; month_days: unknown; show_date: string | null; completed_dates: unknown; created_at: string }
export interface RawDiary { entry_type: string | null; completed: boolean | null; created_at: string; completed_at?: string | null }
export interface RawLesson { completed: boolean; completed_at: string | null; level: string; created_at: string }
export interface RawWord { word: string; mastered: boolean; created_at: string }

export interface ProgressRaw {
  tz: string;
  transactions: RawTransaction[];
  goals: RawGoal[];
  debts: RawDebt[];
  /** null when the savings/debt payment log is not available yet. */
  events: RawEvent[] | null;
  habits: RawHabit[];
  diary: RawDiary[];
  lessons: RawLesson[];
  words: RawWord[];
}

export interface CurrencyTotals { currency: string; income: number; expense: number; net: number; count: number }

export interface PeriodStats {
  goals: {
    total: number;
    done: number;
    inProgress: number;
    rate: number | null;
    /** null when completion dates are not tracked yet */
    completedInPeriod: number | null;
  };
  finance: {
    byCurrency: CurrencyTotals[];
    hasTransactions: boolean;
    savingsTotal: number | null;
    savingsChange: number | null;
    debtPaid: number | null;
    debtRemaining: number | null;
  };
  habits: {
    hasHabits: boolean;
    marks: number;
    planned: number;
    doneScheduled: number;
    rate: number | null;
    currentStreak: number | null;
    maxStreak: number | null;
  };
  activeDays: number;
  tasks: {
    created: number;
    /** null when completion dates are not tracked yet */
    completed: number | null;
    notes: number;
    hasAny: boolean;
  };
  english: {
    hasData: boolean;
    lessonsCompleted: number;
    wordsLearned: number;
    examsPassed: number;
    level: string | null;
    levelFrom: string | null;
    levelTo: string | null;
  };
}

// ---------- helpers ----------

/** Transactions store the user-entered wall-clock date as-is, so the date part is the entry day. */
export const txKey = (tx: RawTransaction) => (tx.created_at ? tx.created_at.slice(0, 10) : null);

const asNumArray = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number).filter((n) => !Number.isNaN(n)) : []);
const asStrSet = (v: unknown): Set<string> =>
  new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").map((s) => s.slice(0, 10)) : []);

const isGoalDone = (g: RawGoal) =>
  !!g.is_completed || (Number(g.target_amount) > 0 && Number(g.current_amount) >= Number(g.target_amount));

const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 100) : null);

/** Whether the habit is scheduled on a given day by its own rules (ignores creation date). */
export function habitScheduledOn(h: RawHabit, key: string): boolean {
  switch (h.schedule_type) {
    case "once":
      return (h.show_date ?? h.created_at?.slice(0, 10)) === key;
    case "weekly": {
      const days = asNumArray(h.weekdays);
      return days.length > 0 && days.includes(dayOfWeek(key));
    }
    case "monthly": {
      const days = asNumArray(h.month_days);
      return days.length > 0 && days.includes(parseKey(key).d);
    }
    default:
      return true;
  }
}

export function habitCompletion(habits: RawHabit[], r: DateRange, today: string, tz: string) {
  const end = minKey(r.end, today);
  let planned = 0;
  let doneScheduled = 0;
  let marks = 0;
  for (const h of habits) {
    const done = asStrSet(h.completed_dates);
    const created = tsToKey(h.created_at, tz) ?? r.start;
    for (const d of done) if (inRange(d, r)) marks++;
    if (end < r.start) continue;
    for (let k = r.start; k <= end; k = addDays(k, 1)) {
      const isDone = done.has(k);
      if (k < created && !isDone) continue;
      if (!habitScheduledOn(h, k)) continue;
      planned++;
      if (isDone) doneScheduled++;
    }
  }
  return { planned, doneScheduled, marks, rate: pct(doneScheduled, planned) };
}

/** Current and longest run of consecutive days in a set of day keys, as of today. */
export function dayStreaks(days: Set<string>, today: string) {
  if (days.size === 0) return { current: 0, max: 0 };
  const sorted = [...days].sort();
  let max = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    run = addDays(sorted[i - 1], 1) === sorted[i] ? run + 1 : 1;
    max = Math.max(max, run);
  }
  // A streak is still alive today until the day ends without a mark.
  let cursor = days.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, max };
}

/** Current and longest run of consecutive days with at least one habit mark. */
export function habitStreaks(habits: RawHabit[], today: string) {
  const days = new Set<string>();
  for (const h of habits) for (const d of asStrSet(h.completed_dates)) if (d <= today) days.add(d);
  return dayStreaks(days, today);
}

function financeTotals(txs: RawTransaction[], r: DateRange): CurrencyTotals[] {
  const map = new Map<string, CurrencyTotals>();
  for (const tx of txs) {
    if (!inRange(txKey(tx), r)) continue;
    if (tx.type !== "income" && tx.type !== "expense") continue;
    const c = tx.currency || "$";
    const row = map.get(c) ?? { currency: c, income: 0, expense: 0, net: 0, count: 0 };
    const amt = Number(tx.amount) || 0;
    if (tx.type === "income") row.income += amt;
    else row.expense += amt;
    row.net = row.income - row.expense;
    row.count++;
    map.set(c, row);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

function activeDayKeys(raw: ProgressRaw, r: DateRange): Set<string> {
  const s = new Set<string>();
  const add = (k: string | null) => { if (inRange(k, r)) s.add(k!); };
  for (const h of raw.habits) for (const d of asStrSet(h.completed_dates)) add(d);
  for (const tx of raw.transactions) add(txKey(tx));
  for (const e of raw.diary) {
    add(tsToKey(e.created_at, raw.tz));
    if (e.completed_at) add(tsToKey(e.completed_at, raw.tz));
  }
  for (const l of raw.lessons) if (l.completed && l.completed_at) add(tsToKey(l.completed_at, raw.tz));
  for (const w of raw.words) add(tsToKey(w.created_at, raw.tz));
  return s;
}

// ---------- main ----------

export function computeStats(raw: ProgressRaw, r: DateRange, today: string): PeriodStats {
  const { tz } = raw;

  // Goals: those that existed by the end of the period.
  const goalsInScope = raw.goals.filter((g) => (tsToKey(g.created_at, tz) ?? "") <= r.end);
  const done = goalsInScope.filter(isGoalDone).length;
  const goalDatesTracked = raw.goals.some((g) => "completed_at" in g);
  const completedInPeriod = goalDatesTracked
    ? raw.goals.filter((g) => g.completed_at && inRange(tsToKey(g.completed_at, tz), r)).length
    : null;

  // Finance
  const byCurrency = financeTotals(raw.transactions, r);
  const goalIds = new Set(raw.goals.map((g) => g.id));
  const savingsTotal = raw.goals.length ? raw.goals.reduce((s, g) => s + (Number(g.current_amount) || 0), 0) : null;
  const sumEvents = (kind: string, filterIds?: Set<string>) =>
    raw.events!
      .filter((e) => e.kind === kind && (!filterIds || filterIds.has(e.ref_id)) && inRange(tsToKey(e.created_at, tz), r))
      .reduce((s, e) => s + Number(e.amount || 0), 0);
  const savingsChange = raw.events && raw.goals.length ? sumEvents("goal_contribution", goalIds) : null;
  const debtRemaining = raw.debts.length
    ? raw.debts.reduce((s, d) => s + Math.max(0, Number(d.total_amount ?? d.amount ?? 0) - Number(d.paid_amount ?? 0)), 0)
    : null;
  const debtPaid = raw.events && raw.debts.length ? sumEvents("debt_payment") : null;

  // Habits
  const hc = habitCompletion(raw.habits, r, today, tz);
  const streaks = raw.habits.length ? habitStreaks(raw.habits, today) : null;

  // Tasks & diary
  const tasks = raw.diary.filter((e) => e.entry_type === "task");
  const notes = raw.diary.filter((e) => e.entry_type !== "task");
  const taskDatesTracked = raw.diary.some((e) => "completed_at" in e);
  const tasksCompleted = taskDatesTracked
    ? tasks.filter((e) => e.completed && e.completed_at && inRange(tsToKey(e.completed_at, tz), r)).length
    : null;

  // English
  const lessonsDone = raw.lessons
    .filter((l) => l.completed && l.completed_at && inRange(tsToKey(l.completed_at, tz), r))
    .sort((a, b) => (a.completed_at! < b.completed_at! ? -1 : 1));
  const realWords = raw.words.filter((w) => !w.word.startsWith("exam:"));
  const exams = raw.words.filter((w) => w.word.startsWith("exam:"));
  const latestLesson = [...raw.lessons].sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
  const levelFrom = lessonsDone[0]?.level ?? null;
  const levelTo = lessonsDone[lessonsDone.length - 1]?.level ?? null;

  return {
    goals: {
      total: goalsInScope.length,
      done,
      inProgress: goalsInScope.length - done,
      rate: pct(done, goalsInScope.length),
      completedInPeriod,
    },
    finance: {
      byCurrency,
      hasTransactions: raw.transactions.length > 0,
      savingsTotal,
      savingsChange,
      debtPaid,
      debtRemaining,
    },
    habits: {
      hasHabits: raw.habits.length > 0,
      marks: hc.marks,
      planned: hc.planned,
      doneScheduled: hc.doneScheduled,
      rate: hc.rate,
      currentStreak: streaks ? streaks.current : null,
      maxStreak: streaks ? streaks.max : null,
    },
    activeDays: activeDayKeys(raw, r).size,
    tasks: {
      created: tasks.filter((e) => inRange(tsToKey(e.created_at, tz), r)).length,
      completed: tasksCompleted,
      notes: notes.filter((e) => inRange(tsToKey(e.created_at, tz), r)).length,
      hasAny: raw.diary.length > 0,
    },
    english: {
      hasData: raw.lessons.length > 0 || raw.words.length > 0,
      lessonsCompleted: lessonsDone.length,
      wordsLearned: realWords.filter((w) => w.mastered && inRange(tsToKey(w.created_at, tz), r)).length,
      examsPassed: exams.filter((w) => inRange(tsToKey(w.created_at, tz), r)).length,
      level: latestLesson?.level ?? null,
      levelFrom,
      levelTo,
    },
  };
}

/** True when the user has no records at all (new account). */
export const isEmptyHistory = (raw: ProgressRaw) =>
  !raw.transactions.length && !raw.goals.length && !raw.debts.length && !raw.habits.length &&
  !raw.diary.length && !raw.lessons.length && !raw.words.length;

/** True when the range contains no activity at all, e.g. a period before the account existed. */
export const hasAnyInRange = (raw: ProgressRaw, r: DateRange) => activeDayKeys(raw, r).size > 0;

// ---------- chart series ----------

export interface SeriesPoint {
  bucket: Bucket;
  income: number;
  expense: number;
  savings: number | null;
  goalsCompleted: number | null;
  habitRate: number | null;
  lessons: number;
  words: number;
}

export function buildSeries(raw: ProgressRaw, r: DateRange, today: string, currency: string | null): SeriesPoint[] {
  const { tz } = raw;
  const buckets = getBuckets(r);
  const goalIds = new Set(raw.goals.map((g) => g.id));
  const savingsTotal = raw.goals.reduce((s, g) => s + (Number(g.current_amount) || 0), 0);
  const goalEvents = (raw.events ?? [])
    .filter((e) => e.kind === "goal_contribution" && goalIds.has(e.ref_id))
    .map((e) => ({ key: tsToKey(e.created_at, tz)!, amount: Number(e.amount) || 0 }));
  const goalDatesTracked = raw.goals.some((g) => "completed_at" in g);

  return buckets.map((b) => {
    const br: DateRange = { start: b.start, end: b.end };
    let income = 0;
    let expense = 0;
    for (const tx of raw.transactions) {
      if (currency && (tx.currency || "$") !== currency) continue;
      if (!inRange(txKey(tx), br)) continue;
      if (tx.type === "income") income += Number(tx.amount) || 0;
      else if (tx.type === "expense") expense += Number(tx.amount) || 0;
    }
    // Savings at bucket end = today's total minus contributions made after it.
    const savings = raw.events && raw.goals.length
      ? savingsTotal - goalEvents.filter((e) => e.key > b.end).reduce((s, e) => s + e.amount, 0)
      : null;
    const goalsCompleted = goalDatesTracked
      ? raw.goals.filter((g) => g.completed_at && inRange(tsToKey(g.completed_at, tz), br)).length
      : null;
    const habitRate = raw.habits.length ? habitCompletion(raw.habits, br, today, tz).rate : null;
    const lessons = raw.lessons.filter((l) => l.completed && l.completed_at && inRange(tsToKey(l.completed_at, tz), br)).length;
    const words = raw.words.filter((w) => !w.word.startsWith("exam:") && w.mastered && inRange(tsToKey(w.created_at, tz), br)).length;
    return { bucket: b, income: Math.round(income), expense: Math.round(expense), savings: savings === null ? null : Math.round(savings), goalsCompleted, habitRate, lessons, words };
  });
}
