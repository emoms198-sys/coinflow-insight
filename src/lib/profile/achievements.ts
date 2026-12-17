// Award rules for Cube. Every award is decided only from records the user
// already has in Cube; nothing here invents points or levels.

export type Tier = "bronze" | "silver" | "gold" | "emerald";
export type AchievementCategory = "discipline" | "finance" | "english" | "productivity" | "growth";
export type AchievementIcon =
  | "footprints" | "target" | "dumbbell" | "medal" | "crown" | "flame" | "mountain"
  | "wallet" | "compass" | "key" | "sparkles" | "flag" | "trophy"
  | "book" | "languages" | "library" | "graduation" | "star"
  | "check" | "list" | "rocket" | "zap" | "pen" | "network";

type Metric =
  | "habitMarks" | "bestHabitStreak" | "txCount" | "txDays" | "debtsPaid" | "allDebtsPaid"
  | "goalsDone" | "wordsLearned" | "tasksDone" | "notes" | "mindMaps" | "englishLevel";

export interface AchievementDef {
  id: string;
  category: AchievementCategory;
  tier: Tier;
  icon: AchievementIcon;
  metric: Metric;
  /** Fixed target; English level awards take theirs from the size of the level. */
  target?: number;
  level?: number;
  titleRu: string;
  titleEn: string;
  /** How to earn it. */
  ruleRu: string;
  ruleEn: string;
}

export interface AchievementInput {
  habits: { completedDates: string[] }[];
  transactions: { date: string }[];
  debts: { totalAmount: number; paidAmount: number }[];
  goals: { targetAmount: number; savedAmount: number }[];
  diary: { entryType: string; completed: boolean }[];
  wordsLearned: number;
  /** Learned and total words per English level, index 0 = level 1. */
  levelLearned: number[];
  levelTotals: number[];
  mindMaps: number;
}

export interface AchievementProgress {
  def: AchievementDef;
  value: number;
  target: number;
  /** Condition is met by the current records. */
  earned: boolean;
  /** 0..1 */
  ratio: number;
}

const LEVEL_TIERS: Tier[] = ["bronze", "bronze", "silver", "silver", "gold", "emerald"];
const LEVEL_ICONS: AchievementIcon[] = ["book", "book", "library", "library", "graduation", "crown"];

export const ACHIEVEMENTS: AchievementDef[] = [
  // Discipline
  { id: "habit_first", category: "discipline", tier: "bronze", icon: "footprints", metric: "habitMarks", target: 1, titleRu: "Первый шаг", titleEn: "First step", ruleRu: "Отметь первую выполненную привычку", ruleEn: "Mark your first completed habit" },
  { id: "habits_10", category: "discipline", tier: "bronze", icon: "target", metric: "habitMarks", target: 10, titleRu: "Начинающий", titleEn: "Beginner", ruleRu: "10 отметок о выполнении привычек", ruleEn: "10 habit completions" },
  { id: "streak_7", category: "discipline", tier: "silver", icon: "flame", metric: "bestHabitStreak", target: 7, titleRu: "Сила воли", titleEn: "Willpower", ruleRu: "Выполняй одну привычку 7 дней подряд", ruleEn: "Complete one habit 7 days in a row" },
  { id: "habits_30", category: "discipline", tier: "silver", icon: "dumbbell", metric: "habitMarks", target: 30, titleRu: "Упорный", titleEn: "Persistent", ruleRu: "30 отметок о выполнении привычек", ruleEn: "30 habit completions" },
  { id: "streak_30", category: "discipline", tier: "gold", icon: "mountain", metric: "bestHabitStreak", target: 30, titleRu: "Железная дисциплина", titleEn: "Iron discipline", ruleRu: "Выполняй одну привычку 30 дней подряд", ruleEn: "Complete one habit 30 days in a row" },
  { id: "habits_100", category: "discipline", tier: "gold", icon: "medal", metric: "habitMarks", target: 100, titleRu: "Мастер привычек", titleEn: "Habit master", ruleRu: "100 отметок о выполнении привычек", ruleEn: "100 habit completions" },
  { id: "habits_365", category: "discipline", tier: "emerald", icon: "crown", metric: "habitMarks", target: 365, titleRu: "Легенда", titleEn: "Legend", ruleRu: "365 отметок о выполнении привычек", ruleEn: "365 habit completions" },
  // Finance
  { id: "tx_first", category: "finance", tier: "bronze", icon: "wallet", metric: "txCount", target: 1, titleRu: "Финансовый старт", titleEn: "Financial start", ruleRu: "Запиши первую операцию", ruleEn: "Record your first transaction" },
  { id: "tx_days_7", category: "finance", tier: "silver", icon: "compass", metric: "txDays", target: 7, titleRu: "Контроль", titleEn: "In control", ruleRu: "Веди учёт финансов в 7 разных дней", ruleEn: "Record transactions on 7 different days" },
  { id: "debt_first", category: "finance", tier: "gold", icon: "key", metric: "debtsPaid", target: 1, titleRu: "Свобода", titleEn: "Freedom", ruleRu: "Полностью погаси один долг", ruleEn: "Fully pay off one debt" },
  { id: "debt_all", category: "finance", tier: "emerald", icon: "sparkles", metric: "allDebtsPaid", target: 1, titleRu: "Свободен от долгов", titleEn: "Debt free", ruleRu: "Погаси все записанные долги", ruleEn: "Pay off every recorded debt" },
  { id: "goal_first", category: "finance", tier: "gold", icon: "flag", metric: "goalsDone", target: 1, titleRu: "Цель достигнута", titleEn: "Goal reached", ruleRu: "Накопи всю сумму одной финансовой цели", ruleEn: "Save the full amount of one goal" },
  { id: "goal_three", category: "finance", tier: "emerald", icon: "trophy", metric: "goalsDone", target: 3, titleRu: "Целеустремлённый", titleEn: "Goal getter", ruleRu: "Достигни трёх финансовых целей", ruleEn: "Reach three savings goals" },
  // English
  { id: "word_first", category: "english", tier: "bronze", icon: "languages", metric: "wordsLearned", target: 1, titleRu: "Первое слово", titleEn: "First word", ruleRu: "Отметь первое изученное слово", ruleEn: "Mark your first learned word" },
  { id: "words_100", category: "english", tier: "silver", icon: "star", metric: "wordsLearned", target: 100, titleRu: "100 слов", titleEn: "100 words", ruleRu: "Изучи 100 слов", ruleEn: "Learn 100 words" },
  { id: "words_500", category: "english", tier: "gold", icon: "star", metric: "wordsLearned", target: 500, titleRu: "500 слов", titleEn: "500 words", ruleRu: "Изучи 500 слов", ruleEn: "Learn 500 words" },
  { id: "words_1000", category: "english", tier: "emerald", icon: "star", metric: "wordsLearned", target: 1000, titleRu: "1000 слов", titleEn: "1000 words", ruleRu: "Изучи 1000 слов", ruleEn: "Learn 1000 words" },
  ...Array.from({ length: 6 }, (_, i): AchievementDef => ({
    id: `english_level_${i + 1}`, category: "english", tier: LEVEL_TIERS[i], icon: LEVEL_ICONS[i], metric: "englishLevel", level: i + 1,
    titleRu: `Уровень ${i + 1} пройден`, titleEn: `Level ${i + 1} complete`,
    ruleRu: `Изучи все слова ${i + 1} уровня английского`, ruleEn: `Learn every word of English level ${i + 1}`,
  })),
  // Productivity
  { id: "task_first", category: "productivity", tier: "bronze", icon: "check", metric: "tasksDone", target: 1, titleRu: "Первая задача", titleEn: "First task", ruleRu: "Выполни первую задачу", ruleEn: "Complete your first task" },
  { id: "tasks_10", category: "productivity", tier: "silver", icon: "list", metric: "tasksDone", target: 10, titleRu: "10 задач", titleEn: "10 tasks", ruleRu: "Выполни 10 задач", ruleEn: "Complete 10 tasks" },
  { id: "tasks_50", category: "productivity", tier: "gold", icon: "zap", metric: "tasksDone", target: 50, titleRu: "50 задач", titleEn: "50 tasks", ruleRu: "Выполни 50 задач", ruleEn: "Complete 50 tasks" },
  { id: "tasks_100", category: "productivity", tier: "emerald", icon: "rocket", metric: "tasksDone", target: 100, titleRu: "100 задач", titleEn: "100 tasks", ruleRu: "Выполни 100 задач", ruleEn: "Complete 100 tasks" },
  // Self-development
  { id: "note_first", category: "growth", tier: "bronze", icon: "pen", metric: "notes", target: 1, titleRu: "Первая запись", titleEn: "First entry", ruleRu: "Сделай первую запись в дневнике", ruleEn: "Write your first diary note" },
  { id: "mindmap_first", category: "growth", tier: "silver", icon: "network", metric: "mindMaps", target: 1, titleRu: "Первая майнд-карта", titleEn: "First mind map", ruleRu: "Создай первую майнд-карту", ruleEn: "Create your first mind map" },
];

export const ACHIEVEMENT_CATEGORIES: { id: AchievementCategory; ru: string; en: string }[] = [
  { id: "discipline", ru: "Дисциплина", en: "Discipline" },
  { id: "finance", ru: "Финансы", en: "Finance" },
  { id: "english", ru: "Английский язык", en: "English" },
  { id: "productivity", ru: "Продуктивность", en: "Productivity" },
  { id: "growth", ru: "Саморазвитие", en: "Self-development" },
];

const dayNumber = (key: string) => {
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
};

/** Longest run of consecutive calendar days in which one habit was completed. */
export function longestRun(dates: string[]): number {
  const days = [...new Set(dates.filter((d) => typeof d === "string" && d.length >= 10).map(dayNumber))]
    .filter((n) => !Number.isNaN(n))
    .sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

const isDebtPaid = (d: { totalAmount: number; paidAmount: number }) => d.totalAmount > 0 && d.paidAmount >= d.totalAmount;
const isGoalDone = (g: { targetAmount: number; savedAmount: number }) => g.targetAmount > 0 && g.savedAmount >= g.targetAmount;

export function evaluateAchievements(input: AchievementInput): AchievementProgress[] {
  const metrics = {
    habitMarks: input.habits.reduce((s, h) => s + new Set(h.completedDates).size, 0),
    bestHabitStreak: input.habits.reduce((m, h) => Math.max(m, longestRun(h.completedDates)), 0),
    txCount: input.transactions.length,
    txDays: new Set(input.transactions.map((t) => t.date.slice(0, 10))).size,
    debtsPaid: input.debts.filter(isDebtPaid).length,
    allDebtsPaid: input.debts.length > 0 && input.debts.every(isDebtPaid) ? 1 : 0,
    goalsDone: input.goals.filter(isGoalDone).length,
    wordsLearned: input.wordsLearned,
    tasksDone: input.diary.filter((e) => e.entryType === "task" && e.completed).length,
    notes: input.diary.filter((e) => e.entryType !== "task").length,
    mindMaps: input.mindMaps,
  };

  return ACHIEVEMENTS.map((def) => {
    let value: number;
    let target: number;
    if (def.metric === "englishLevel") {
      value = input.levelLearned[def.level! - 1] ?? 0;
      target = input.levelTotals[def.level! - 1] ?? 0;
    } else {
      value = metrics[def.metric];
      target = def.target!;
    }
    const earned = target > 0 && value >= target;
    return { def, value: Math.min(value, target), target, earned, ratio: target > 0 ? Math.min(1, value / target) : 0 };
  });
}

/** Awards earned now that are not stored yet — the only ones that should be saved. */
export const newlyEarned = (progress: AchievementProgress[], storedIds: Iterable<string>): string[] => {
  const stored = new Set(storedIds);
  return progress.filter((p) => p.earned && !stored.has(p.def.id)).map((p) => p.def.id);
};

/** Learned words per English level (index 0 = level 1); a word that belongs to two levels counts in each. */
export const countLevelLearned = (bank: { en: string; level: number }[], learned: Set<string>, levels = 6): number[] =>
  Array.from({ length: levels }, (_, i) => bank.filter((w) => w.level === i + 1 && learned.has(w.en)).length);
