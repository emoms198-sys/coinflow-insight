import React, { createContext, useContext, useState, useMemo, useCallback, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";

export type TransactionCategory =
  | "salary"
  | "freelance"
  | "food"
  | "transport"
  | "entertainment"
  | "shopping"
  | "bills"
  | "health"
  | "education"
  | "other";

export interface Transaction {
  id: string;
  title: string;
  amount: number;
  type: "income" | "expense";
  category: TransactionCategory;
  date: string;
  time?: string;
  currency: Currency;
}

export interface Debt {
  id: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  savedAmount: number;
  dueDate?: string;
  archivedAt?: string | null;
}

export interface MonthlyExpense {
  id: string;
  title: string;
  amount: number;
  category: TransactionCategory;
}

export interface HabitCategory {
  id: string;
  name: string;
  color?: string;
}

export interface Habit {
  id: string;
  title: string;
  time: string;
  durationMinutes: number;
  completedDates: string[];
  categoryId: string;
  weekdays: number[];
  repeatCount: number;
  scheduleType: "once" | "daily" | "weekly" | "monthly";
  monthDays: number[];
  showDate?: string;
  notificationEnabled: boolean;
  telegramNotifications: boolean;
}

export interface DiaryEntry {
  id: string;
  text: string;
  date: string;
  entryType: "note" | "task";
  completed: boolean;
  title: string;
  mood: string;
  gratitude: string;
  summary: string;
  lessons: string;
  /** Paths of the entry's photos in the private diary storage. */
  photos: string[];
}

/** Fields of a diary entry the editor may change. */
export type DiaryPatch = Partial<Pick<DiaryEntry, "text" | "title" | "mood" | "gratitude" | "summary" | "lessons" | "photos">>;

const DIARY_COLUMNS: Record<keyof DiaryPatch, string> = {
  text: "content", title: "title", mood: "mood", gratitude: "gratitude", summary: "day_summary", lessons: "lessons", photos: "photos",
};

const toDiaryRow = (patch: DiaryPatch) =>
  Object.fromEntries(Object.entries(patch).map(([key, value]) => [DIARY_COLUMNS[key as keyof DiaryPatch], value]));

const toDiaryEntry = (r: any): DiaryEntry => ({
  id: r.id,
  text: r.content ?? "",
  date: r.created_at,
  entryType: (r.entry_type || "note") as "note" | "task",
  completed: r.completed || false,
  title: r.title ?? "",
  mood: r.mood ?? "",
  gratitude: r.gratitude ?? "",
  summary: r.day_summary ?? "",
  lessons: r.lessons ?? "",
  photos: r.photos ?? [],
});

export type Currency = "$" | "₽" | "€" | "£" | "¥" | "SM";
export type Language = "ru" | "en";
export type AppTheme = "dark" | "light" | "purple" | "blue" | "cyan" | "glass";

const CATEGORY_LABELS: Record<Language, Record<TransactionCategory, string>> = {
  ru: {
    salary: "Зарплата", freelance: "Фриланс", food: "Еда и напитки",
    transport: "Транспорт", entertainment: "Развлечения", shopping: "Покупки",
    bills: "Счета", health: "Здоровье", education: "Образование", other: "Другое",
  },
  en: {
    salary: "Salary", freelance: "Freelance", food: "Food & Drinks",
    transport: "Transport", entertainment: "Entertainment", shopping: "Shopping",
    bills: "Bills", health: "Health", education: "Education", other: "Other",
  },
};

export const CATEGORY_EMOJIS: Record<TransactionCategory, string> = {
  salary: "💼", freelance: "💻", food: "🍔", transport: "🚗",
  entertainment: "🎮", shopping: "🛍️", bills: "📄", health: "❤️",
  education: "🎓", other: "📦",
};

const CATEGORY_COLORS: Record<TransactionCategory, string> = {
  food: "hsl(160, 84%, 39%)", transport: "hsl(200, 80%, 50%)",
  entertainment: "hsl(280, 70%, 55%)", shopping: "hsl(38, 92%, 50%)",
  bills: "hsl(0, 72%, 51%)", health: "hsl(340, 70%, 55%)",
  education: "hsl(210, 70%, 55%)", salary: "hsl(160, 84%, 39%)",
  freelance: "hsl(180, 60%, 45%)", other: "hsl(220, 10%, 50%)",
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
function saveJSON(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

export type Screen = "dashboard" | "habits" | "english" | "diary" | "ai_chat" | "chats";

interface FinanceContextType {
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id">) => void;
  updateTransaction: (id: string, updates: Partial<Omit<Transaction, "id">>) => void;
  removeTransaction: (id: string) => void;
  monthlyIncome: number;
  monthlyExpenses: number;
  savings: number;
  savingsPercentage: number;
  dailyAverage: number;
  remainingBudget: number;
  projectedSavings3m: number;
  expensesByCategory: { name: string; value: number; fill: string }[];
  monthlyBalanceData: { month: string; balance: number; income: number; expenses: number }[];
  healthScore: number;
  totalsByCurrency: { currency: Currency; income: number; expenses: number; savings: number }[];
  insights: string[];
  debts: Debt[];
  totalDebt: number;
  addDebt: (title: string, amount: number, dueDate: string) => void;
  removeDebt: (id: string) => void;
  payDebt: (id: string, amount: number) => Promise<boolean>;
  updateDebt: (id: string, updates: { title?: string; totalAmount?: number; dueDate?: string }) => void;
  goals: SavingsGoal[];
  totalGoalTarget: number;
  addGoal: (title: string, targetAmount: number, dueDate?: string) => void;
  removeGoal: (id: string) => void;
  addToGoal: (id: string, amount: number) => Promise<boolean>;
  updateGoal: (id: string, updates: { title?: string; targetAmount?: number; dueDate?: string }) => Promise<boolean>;
  setGoalArchived: (id: string, archived: boolean) => Promise<void>;
  recurringExpenses: MonthlyExpense[];
  totalRecurring: number;
  addRecurringExpense: (title: string, amount: number, category: TransactionCategory) => void;
  removeRecurringExpense: (id: string) => void;
  allocation: { forRecurring: number; forDebts: number; forGoals: number; dailyTotal: number; recommendedDebtPayment: number; dailyDebtPayment: number; dailyGoalPayment: number };
  habits: Habit[];
  habitCategories: HabitCategory[];
  addHabitCategory: (name: string, color?: string) => void;
  removeHabitCategory: (id: string) => void;
  addHabit: (h: Omit<Habit, "id" | "completedDates">) => void;
  removeHabit: (id: string) => void;
  toggleHabit: (id: string) => string | null;
  diaryEntries: DiaryEntry[];
  addDiaryEntry: (text: string, entryType?: "note" | "task", extra?: DiaryPatch) => Promise<{ id: string; text: string } | undefined>;
  /** Saves the changed fields of an entry; false when the save failed. */
  saveDiaryEntry: (id: string, patch: DiaryPatch) => Promise<boolean>;
  removeDiaryEntry: (id: string) => void;
  updateDiaryEntry: (id: string, text: string) => void;
  toggleDiaryTask: (id: string) => void;
  learnedWords: string[];
  markWordLearned: (word: string) => void;
  unmarkWordLearned: (word: string) => void;
  passedExams: string[];
  markExamPassed: (examKey: string) => void;
  currency: Currency;
  setCurrency: (c: Currency) => void;
  language: Language;
  setLanguage: (l: Language) => void;
  categoryLabels: Record<TransactionCategory, string>;
  categoryEmojis: Record<TransactionCategory, string>;
  categoryColors: Record<TransactionCategory, string>;
  t: (ru: string, en: string) => string;
  fmt: (n: number) => string;
  hiddenScreens: Screen[];
  toggleScreenVisibility: (screen: Screen) => void;
  theme: AppTheme;
  setTheme: (t: AppTheme) => void;
  selectedMonth: number;
  selectedYear: number;
  setSelectedMonth: (m: number) => void;
  setSelectedYear: (y: number) => void;
  isCurrentMonth: boolean;
  /** True once the user's records have been read from the database. */
  dataLoaded: boolean;
  /** True when the last read of the user's records failed. */
  dataError: boolean;
  reloadData: () => void;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

async function getUserId(): Promise<string> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? "";
}

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // === Supabase-backed state ===
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [learnedWords, setLearnedWords] = useState<string[]>([]);
  const [passedExams, setPassedExams] = useState<string[]>([]);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [dataError, setDataError] = useState(false);

  // === localStorage-backed state (no DB tables) ===
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<MonthlyExpense[]>(() => loadJSON("fin_recurring", []));
  const [habitCategories, setHabitCategories] = useState<HabitCategory[]>(() => loadJSON("fin_habit_cats", []));
  const [currency, setCurrencyState] = useState<Currency>(() => loadJSON("fin_currency", "$"));
  const [language, setLanguageState] = useState<Language>(() => loadJSON("fin_language", "ru"));
  const [hiddenScreens, setHiddenScreens] = useState<Screen[]>(() => loadJSON("fin_hidden_screens", []));
  const [theme, setThemeState] = useState<AppTheme>(() => loadJSON("fin_theme", "dark"));

  // Persist localStorage items
  useEffect(() => { saveJSON("fin_recurring", recurringExpenses); }, [recurringExpenses]);
  useEffect(() => { saveJSON("fin_habit_cats", habitCategories); }, [habitCategories]);
  useEffect(() => { saveJSON("fin_currency", currency); }, [currency]);
  useEffect(() => { saveJSON("fin_language", language); }, [language]);
  useEffect(() => { saveJSON("fin_hidden_screens", hiddenScreens); }, [hiddenScreens]);
  useEffect(() => { saveJSON("fin_theme", theme); document.documentElement.setAttribute("data-theme", theme); }, [theme]);
  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); }, []);

  // === Load from Supabase ===
  const loadAll = useCallback(async () => {
    const uid = await getUserId();
    if (!uid) return;

    const [txRes, debtRes, habitRes, diaryRes, wordRes, goalRes] = await Promise.all([
      supabase.from("transactions").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
      supabase.from("debts").select("*").eq("user_id", uid),
      supabase.from("habits").select("*").eq("user_id", uid),
      supabase.from("diary_entries").select("*").eq("user_id", uid).order("created_at", { ascending: false }),
      supabase.from("words").select("*").eq("user_id", uid),
      supabase.from("goals").select("*").eq("user_id", uid),
    ]);

    if (txRes.data) setTransactions(txRes.data.map((r: any) => ({
      id: r.id,
      title: r.description || "",
      amount: Number(r.amount),
      type: r.type as "income" | "expense",
      category: (r.category || "other") as TransactionCategory,
      date: r.created_at.split("T")[0],
      time: r.created_at.split("T")[1]?.substring(0, 5),
      currency: (r.currency || "$") as Currency,
    })));

    if (debtRes.data) setDebts(debtRes.data.map((r: any) => ({
      id: r.id,
      title: r.name,
      totalAmount: Number(r.total_amount ?? r.amount),
      paidAmount: Number(r.paid_amount ?? 0),
      dueDate: r.deadline || "",
    })));

    if (habitRes.data) setHabits(habitRes.data.map((r: any) => ({
      id: r.id,
      title: r.name,
      time: r.time || "08:00",
      durationMinutes: r.duration || 0,
      completedDates: Array.isArray(r.completed_dates) ? r.completed_dates : [],
      categoryId: r.category_id || r.category || "",
      weekdays: Array.isArray(r.weekdays) ? r.weekdays : [],
      repeatCount: r.repeat_count || 1,
      scheduleType: (r.schedule_type || "daily") as "once" | "daily" | "weekly" | "monthly",
      monthDays: Array.isArray(r.month_days) ? r.month_days : [],
      showDate: r.show_date || (r.schedule_type === "once" ? (r.created_at ? String(r.created_at).split("T")[0] : undefined) : undefined),
      notificationEnabled: r.notification_enabled !== false,
      telegramNotifications: r.telegram_notifications_enabled === true,
    })));

    if (diaryRes.data) setDiaryEntries(diaryRes.data.map(toDiaryEntry));

    if (wordRes.data) {
      setLearnedWords(wordRes.data.filter((w: any) => w.mastered).map((w: any) => w.word));
      setPassedExams(wordRes.data.filter((w: any) => w.word.startsWith("exam:")).map((w: any) => w.word.replace("exam:", "")));
    }

    if (goalRes.data) setGoals(goalRes.data.map((r: any) => ({
      id: r.id,
      title: r.name,
      targetAmount: Number(r.target_amount),
      savedAmount: Number(r.current_amount),
      dueDate: r.deadline || undefined,
      category: r.category || "",
      archivedAt: r.archived_at || null,
    })));
    const loadFailed = [txRes, debtRes, habitRes, diaryRes, wordRes, goalRes].some((r) => r.error);
    setDataError(loadFailed);
    if (!loadFailed) setDataLoaded(true);
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // === Realtime: refresh when Telegram bot or other clients change data ===
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    (async () => {
      const uid = await getUserId();
      if (!uid || cancelled) return;
      const filter = `user_id=eq.${uid}`;
      channel = supabase
        .channel(`user-data-${uid}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "transactions", filter }, () => loadAll())
        .on("postgres_changes", { event: "*", schema: "public", table: "debts", filter }, () => loadAll())
        .on("postgres_changes", { event: "*", schema: "public", table: "goals", filter }, () => loadAll())
        .on("postgres_changes", { event: "*", schema: "public", table: "habits", filter }, () => loadAll())
        .on("postgres_changes", { event: "*", schema: "public", table: "diary_entries", filter }, () => loadAll())
        .subscribe();
    })();

    // Also refresh when tab regains focus (fallback if realtime is delayed)
    const onFocus = () => loadAll();
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", onFocus);
      if (channel) supabase.removeChannel(channel);
    };
  }, [loadAll]);


  const setTheme = (t: AppTheme) => setThemeState(t);
  const toggleScreenVisibility = (screen: Screen) => {
    setHiddenScreens((prev) => prev.includes(screen) ? prev.filter((s) => s !== screen) : [...prev, screen]);
  };
  const setCurrency = (c: Currency) => setCurrencyState(c);
  const setLanguage = (l: Language) => setLanguageState(l);
  const t = useCallback((ru: string, en: string) => language === "ru" ? ru : en, [language]);
  const categoryLabels = CATEGORY_LABELS[language];

  // === TRANSACTIONS ===
  const addTransaction = async (tx: Omit<Transaction, "id">) => {
    const uid = await getUserId();
    const dateTime = tx.time ? `${tx.date}T${tx.time}:00` : `${tx.date}T00:00:00`;
    const { data, error } = await supabase.from("transactions").insert({
      user_id: uid,
      type: tx.type,
      category: tx.category,
      amount: tx.amount,
      description: tx.title,
      created_at: dateTime,
      currency: tx.currency,
    } as any).select().single();
    if (data && !error) {
      setTransactions((prev) => [{
        id: data.id,
        title: data.description || "",
        amount: Number(data.amount),
        type: data.type as "income" | "expense",
        category: (data.category || "other") as TransactionCategory,
        date: data.created_at.split("T")[0],
        time: data.created_at.split("T")[1]?.substring(0, 5),
        currency: ((data as any).currency || tx.currency) as Currency,
      }, ...prev]);
    }
  };

  const updateTransaction = async (id: string, updates: Partial<Omit<Transaction, "id">>) => {
    const dbUpdates: any = {};
    if (updates.title !== undefined) dbUpdates.description = updates.title;
    if (updates.amount !== undefined) dbUpdates.amount = updates.amount;
    if (updates.type !== undefined) dbUpdates.type = updates.type;
    if (updates.category !== undefined) dbUpdates.category = updates.category;
    if (updates.date !== undefined || updates.time !== undefined) {
      const existing = transactions.find((t) => t.id === id);
      const date = updates.date ?? existing?.date ?? new Date().toISOString().split("T")[0];
      const time = updates.time ?? existing?.time ?? "00:00";
      dbUpdates.created_at = `${date}T${time}:00`;
    }
    await supabase.from("transactions").update(dbUpdates).eq("id", id);
    setTransactions((prev) => prev.map((tx) => tx.id === id ? { ...tx, ...updates } : tx));
  };

  const removeTransaction = async (id: string) => {
    await supabase.from("transactions").delete().eq("id", id);
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  // === DEBTS ===
  const totalDebt = useMemo(() => debts.reduce((s, d) => s + (d.totalAmount - d.paidAmount), 0), [debts]);
  const addDebt = async (title: string, amount: number, dueDate: string) => {
    const uid = await getUserId();
    const { data, error } = await supabase.from("debts").insert({
      user_id: uid,
      name: title,
      amount: amount,
      total_amount: amount,
      paid_amount: 0,
      deadline: dueDate || null,
    }).select().single();
    if (data && !error) {
      setDebts((prev) => [...prev, {
        id: data.id,
        title: data.name,
        totalAmount: Number(data.total_amount ?? data.amount),
        paidAmount: Number(data.paid_amount ?? 0),
        dueDate: data.deadline || "",
      }]);
    }
  };
  const removeDebt = async (id: string) => {
    await supabase.from("debts").delete().eq("id", id);
    setDebts((prev) => prev.filter((d) => d.id !== id));
  };
  // A payment and its history row are written together on the server, so one tap is never counted twice.
  const paymentsInFlight = useRef(new Set<string>());
  const recordPayment = async (kind: "debt" | "goal", id: string, amount: number): Promise<number | null> => {
    if (!(amount > 0) || paymentsInFlight.current.has(id)) return null;
    paymentsInFlight.current.add(id);
    try {
      const { data, error } = await supabase.rpc("record_finance_payment", { _kind: kind, _target_id: id, _amount: amount, _client_id: crypto.randomUUID() });
      if (error) { console.error("record_finance_payment", error); return null; }
      return Number(data);
    } finally {
      paymentsInFlight.current.delete(id);
    }
  };
  const payDebt = async (id: string, amount: number) => {
    const paid = await recordPayment("debt", id, amount);
    if (paid === null) return false;
    setDebts((prev) => prev.map((d) => d.id === id ? { ...d, paidAmount: paid } : d));
    return true;
  };
  const updateDebt = async (id: string, updates: { title?: string; totalAmount?: number; dueDate?: string }) => {
    const dbUpdates: any = {};
    if (updates.title !== undefined) dbUpdates.name = updates.title;
    if (updates.totalAmount !== undefined) {
      dbUpdates.total_amount = updates.totalAmount;
      dbUpdates.amount = updates.totalAmount;
    }
    if (updates.dueDate !== undefined) dbUpdates.deadline = updates.dueDate || null;
    await supabase.from("debts").update(dbUpdates).eq("id", id);
    setDebts((prev) => prev.map((d) => d.id === id ? { ...d, ...updates } : d));
  };


  const totalGoalTarget = useMemo(() => goals.reduce((s, g) => s + (g.targetAmount - g.savedAmount), 0), [goals]);
  const addGoal = async (title: string, targetAmount: number, dueDate?: string) => {
    const uid = await getUserId();
    const { data, error } = await supabase.from("goals").insert({
      user_id: uid,
      name: title,
      target_amount: targetAmount,
      current_amount: 0,
      deadline: dueDate || null,
    }).select().single();
    if (data && !error) {
      setGoals((prev) => [...prev, {
        id: data.id,
        title: (data as any).name,
        targetAmount: Number((data as any).target_amount),
        savedAmount: Number((data as any).current_amount),
        dueDate: (data as any).deadline || undefined,
      }]);
    }
  };
  const removeGoal = async (id: string) => {
    await supabase.from("goals").delete().eq("id", id);
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };
  const addToGoal = async (id: string, amount: number) => {
    const saved = await recordPayment("goal", id, amount);
    if (saved === null) return false;
    setGoals((prev) => prev.map((g) => g.id === id ? { ...g, savedAmount: saved } : g));
    return true;
  };
  const updateGoal = async (id: string, updates: { title?: string; targetAmount?: number; dueDate?: string }) => {
    const goal = goals.find((g) => g.id === id);
    if (!goal) return false;
    const target = updates.targetAmount ?? goal.targetAmount;
    const dbUpdates: any = { is_completed: goal.savedAmount >= target };
    if (updates.title !== undefined) dbUpdates.name = updates.title;
    if (updates.targetAmount !== undefined) dbUpdates.target_amount = updates.targetAmount;
    if (updates.dueDate !== undefined) dbUpdates.deadline = updates.dueDate || null;
    const { error } = await supabase.from("goals").update(dbUpdates).eq("id", id);
    if (error) return false;
    setGoals((prev) => prev.map((g) => g.id === id ? { ...g, ...updates, dueDate: updates.dueDate !== undefined ? (updates.dueDate || undefined) : g.dueDate } : g));
    return true;
  };
  const setGoalArchived = async (id: string, archived: boolean) => {
    const archivedAt = archived ? new Date().toISOString() : null;
    const { error } = await supabase.from("goals").update({ archived_at: archivedAt } as any).eq("id", id);
    if (!error) setGoals((prev) => prev.map((g) => g.id === id ? { ...g, archivedAt } : g));
  };

  // === RECURRING EXPENSES (localStorage) ===
  const totalRecurring = useMemo(() => recurringExpenses.reduce((s, e) => s + e.amount, 0), [recurringExpenses]);
  const addRecurringExpense = (title: string, amount: number, category: TransactionCategory) => {
    setRecurringExpenses((prev) => [...prev, { id: Date.now().toString(), title, amount, category }]);
  };
  const removeRecurringExpense = (id: string) => setRecurringExpenses((prev) => prev.filter((e) => e.id !== id));

  // === HABIT CATEGORIES (localStorage) ===
  const addHabitCategory = (name: string, color?: string) => {
    setHabitCategories((prev) => [...prev, { id: Date.now().toString(), name, color: color || "hsl(var(--primary))" }]);
  };
  const removeHabitCategory = (id: string) => setHabitCategories((prev) => prev.filter((c) => c.id !== id));

  // === HABITS ===
  const addHabit = async (h: Omit<Habit, "id" | "completedDates">) => {
    const uid = await getUserId();
    const todayStr = new Date().toISOString().split("T")[0];
    const showDate = h.scheduleType === "once" ? (h.showDate || todayStr) : null;
    const { localTimeToUtcTime, fetchUserTimezone } = await import("@/lib/tzUtils");
    const tz = await fetchUserTimezone(supabase as any);
    const reminderUtc = h.time ? localTimeToUtcTime(h.time, tz) : null;
    const { data, error } = await supabase.from("habits").insert({
      user_id: uid,
      name: h.title,
      category: h.categoryId,
      category_id: h.categoryId,
      time: h.time || null,
      reminder_time_utc: reminderUtc,
      duration: h.durationMinutes,
      completed: false,
      weekdays: h.weekdays as any,
      month_days: h.monthDays as any,
      schedule_type: h.scheduleType,
      show_date: showDate,
      repeat_count: h.repeatCount,
      completed_dates: [] as any,
      notification_enabled: h.notificationEnabled,
      telegram_notifications_enabled: h.telegramNotifications,
    } as any).select().single();
    if (data && !error) {
      // Verify reminder_time_utc was saved; retry conversion if empty
      if (h.time && !(data as any).reminder_time_utc) {
        const retryUtc = localTimeToUtcTime(h.time, tz || "Europe/Moscow");
        console.warn(`[addHabit] reminder_time_utc empty for ${data.id}, retrying with ${retryUtc}`);
        const { error: upErr } = await supabase
          .from("habits")
          .update({ reminder_time_utc: retryUtc } as any)
          .eq("id", (data as any).id);
        if (upErr) console.error("[addHabit] retry failed", upErr);
        else (data as any).reminder_time_utc = retryUtc;
      }
      setHabits((prev) => [...prev, {
        id: data.id,
        title: (data as any).name,
        time: (data as any).time || "08:00",
        durationMinutes: (data as any).duration || 0,
        completedDates: [],
        categoryId: (data as any).category_id || (data as any).category || "",
        weekdays: Array.isArray((data as any).weekdays) ? (data as any).weekdays : [],
        repeatCount: (data as any).repeat_count || 1,
        scheduleType: ((data as any).schedule_type || "daily") as "once" | "daily" | "weekly" | "monthly",
        monthDays: Array.isArray((data as any).month_days) ? (data as any).month_days : [],
        showDate: (data as any).show_date || undefined,
        notificationEnabled: (data as any).notification_enabled !== false,
        telegramNotifications: (data as any).telegram_notifications_enabled === true,
      }]);
    }
  };

  const removeHabit = async (id: string) => {
    await supabase.from("habits").delete().eq("id", id);
    setHabits((prev) => prev.filter((h) => h.id !== id));
  };

  const toggleHabit = (id: string): string | null => {
    const today = new Date().toISOString().split("T")[0];
    let message: string | null = null;
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const alreadyDone = h.completedDates.includes(today);
        let newDates: string[];
        if (!alreadyDone) {
          message = language === "ru"
            ? `🎉 Отлично! Вы выполнили "${h.title}"!`
            : `🎉 Great! You completed "${h.title}"!`;
          newDates = [...h.completedDates, today];
        } else {
          newDates = h.completedDates.filter((d) => d !== today);
        }
        // Update in Supabase (fire and forget)
        supabase.from("habits").update({
          completed_dates: newDates as any,
          completed: newDates.includes(today),
        }).eq("id", id).then();
        return { ...h, completedDates: newDates };
      })
    );
    return message;
  };

  // === DIARY ===
  const addDiaryEntry = async (text: string, entryType: "note" | "task" = "note", extra: DiaryPatch = {}) => {
    const uid = await getUserId();
    const { data, error } = await supabase.from("diary_entries").insert({
      ...toDiaryRow(extra),
      user_id: uid,
      content: text,
      entry_type: entryType,
      completed: false,
    } as any).select().single();
    if (data && !error) {
      const entry = toDiaryEntry(data);
      setDiaryEntries((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)]);
      return { id: entry.id, text: entry.text };
    }
    return undefined;
  };

  const saveDiaryEntry = async (id: string, patch: DiaryPatch) => {
    const { error } = await supabase.from("diary_entries").update(toDiaryRow(patch) as any).eq("id", id);
    if (error) return false;
    setDiaryEntries((prev) => prev.map((e) => e.id === id ? { ...e, ...patch } : e));
    return true;
  };

  const removeDiaryEntry = async (id: string) => {
    await supabase.from("diary_entries").delete().eq("id", id);
    setDiaryEntries((prev) => prev.filter((e) => e.id !== id));
  };

  const updateDiaryEntry = async (id: string, text: string) => {
    await supabase.from("diary_entries").update({ content: text }).eq("id", id);
    setDiaryEntries((prev) => prev.map((e) => e.id === id ? { ...e, text } : e));
  };

  const toggleDiaryTask = async (id: string) => {
    const entry = diaryEntries.find((e) => e.id === id);
    if (!entry) return;
    const newCompleted = !entry.completed;
    await supabase.from("diary_entries").update({ completed: newCompleted } as any).eq("id", id);
    setDiaryEntries((prev) => prev.map((e) => e.id === id ? { ...e, completed: newCompleted } : e));
  };

  // === WORDS ===
  const markWordLearned = async (word: string) => {
    if (learnedWords.includes(word)) return;
    const uid = await getUserId();
    await supabase.from("words").upsert({
      user_id: uid,
      word,
      mastered: true,
      level: 1,
    }, { onConflict: "user_id,word" }).then();
    setLearnedWords((prev) => [...prev, word]);
  };

  const unmarkWordLearned = async (word: string) => {
    const uid = await getUserId();
    await supabase.from("words").delete().eq("user_id", uid).eq("word", word);
    setLearnedWords((prev) => prev.filter((w) => w !== word));
  };

  const markExamPassed = async (examKey: string) => {
    if (passedExams.includes(examKey)) return;
    const uid = await getUserId();
    await supabase.from("words").upsert({
      user_id: uid,
      word: `exam:${examKey}`,
      mastered: true,
      level: 1,
    }, { onConflict: "user_id,word" }).then();
    setPassedExams((prev) => [...prev, examKey]);
  };

  // === COMPUTED ===
  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const isCurrentMonth = selectedMonth === now.getMonth() && selectedYear === now.getFullYear();

  const monthlyTxs = useMemo(
    () => transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === selectedMonth && d.getFullYear() === selectedYear;
    }),
    [transactions, selectedMonth, selectedYear]
  );

  const monthlyIncome = useMemo(() => monthlyTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0), [monthlyTxs]);
  const monthlyExpenses = useMemo(() => monthlyTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0), [monthlyTxs]);
  const savings = monthlyIncome - monthlyExpenses;
  const savingsPercentage = monthlyIncome > 0 ? (savings / monthlyIncome) * 100 : 0;

  const totalsByCurrency = useMemo(() => {
    const map: Record<string, { income: number; expenses: number }> = {};
    monthlyTxs.forEach((tx) => {
      const c = (tx.currency || "$") as Currency;
      if (!map[c]) map[c] = { income: 0, expenses: 0 };
      if (tx.type === "income") map[c].income += tx.amount;
      else map[c].expenses += tx.amount;
    });
    const currencyOrder: Currency[] = ["$", "€", "₽", "£", "¥", "SM"];
    return (Object.keys(map) as Currency[])
      .sort((a, b) => currencyOrder.indexOf(a) - currencyOrder.indexOf(b))
      .map((c) => ({
        currency: c,
        income: map[c].income,
        expenses: map[c].expenses,
        savings: map[c].income - map[c].expenses,
      }));
  }, [monthlyTxs]);

  const dayOfMonth = isCurrentMonth ? now.getDate() : new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const dailyAverage = dayOfMonth > 0 ? monthlyExpenses / dayOfMonth : 0;
  const remainingBudget = isCurrentMonth
    ? monthlyIncome - monthlyExpenses - dailyAverage * (daysInMonth - dayOfMonth)
    : monthlyIncome - monthlyExpenses;
  const projectedSavings3m = savings * 3;

  const allocation = useMemo(() => {
    const forRecurring = totalRecurring;
    let recommendedDebtPayment = 0;
    debts.forEach((d) => {
      const remaining = d.totalAmount - d.paidAmount;
      if (remaining <= 0) return;
      if (d.dueDate) {
        const due = new Date(d.dueDate);
        const daysLeft = Math.max(1, Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        recommendedDebtPayment += remaining / daysLeft * 30;
      } else {
        recommendedDebtPayment += remaining * 0.1;
      }
    });
    const forDebts = recommendedDebtPayment;
    const dailyDebtPayment = recommendedDebtPayment / 30;

    let recommendedGoalPayment = 0;
    goals.forEach((g) => {
      const remaining = g.targetAmount - g.savedAmount;
      if (remaining <= 0) return;
      if (g.dueDate) {
        const due = new Date(g.dueDate);
        const daysLeft = Math.max(1, Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
        recommendedGoalPayment += remaining / daysLeft * 30;
      } else {
        recommendedGoalPayment += remaining * 0.05;
      }
    });
    const forGoals = recommendedGoalPayment;
    const dailyGoalPayment = recommendedGoalPayment / 30;

    const dailyTotal = (forRecurring + forDebts + forGoals) / 30;
    return { forRecurring, forDebts, forGoals, dailyTotal, recommendedDebtPayment, dailyDebtPayment, dailyGoalPayment };
  }, [totalRecurring, debts, goals, monthlyIncome, monthlyExpenses]);

  const expensesByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthlyTxs.filter((t) => t.type === "expense").forEach((t) => {
      map[t.category] = (map[t.category] || 0) + t.amount;
    });
    return Object.entries(map).map(([key, value]) => ({
      name: categoryLabels[key as TransactionCategory],
      value,
      fill: CATEGORY_COLORS[key as TransactionCategory] || "hsl(220,10%,50%)",
    }));
  }, [monthlyTxs, categoryLabels]);

  const monthlyBalanceData = useMemo(() => {
    // Per-day running balance for the selected month — shows real ups/downs.
    const days = daysInMonth;
    const perDay: { income: number; expenses: number }[] = Array.from({ length: days }, () => ({ income: 0, expenses: 0 }));
    monthlyTxs.forEach((tx) => {
      const d = new Date(tx.date).getDate() - 1;
      if (d < 0 || d >= days) return;
      if (tx.type === "income") perDay[d].income += tx.amount;
      else perDay[d].expenses += tx.amount;
    });
    let running = 0;
    return perDay.map((p, i) => {
      running += p.income - p.expenses;
      return {
        month: String(i + 1),
        balance: Math.round(running),
        income: Math.round(p.income),
        expenses: Math.round(p.expenses),
      };
    });
  }, [monthlyTxs, daysInMonth]);

  const healthScore = useMemo(() => {
    let score = 50;
    if (savingsPercentage >= 20) score += 30;
    else if (savingsPercentage >= 10) score += 20;
    else if (savingsPercentage > 0) score += 10;
    else score -= 20;
    if (monthlyExpenses < monthlyIncome * 0.7) score += 10;
    if (dailyAverage < monthlyIncome / 30 * 0.8) score += 10;
    return Math.min(100, Math.max(0, score));
  }, [savingsPercentage, monthlyExpenses, monthlyIncome, dailyAverage]);

  const insights = useMemo(() => {
    const list: string[] = [];
    if (language === "ru") {
      if (monthlyExpenses > monthlyIncome) list.push("⚠️ Расходы превышают доходы!");
      if (savingsPercentage < 10 && savingsPercentage >= 0) list.push("💡 Откладывайте минимум 20% дохода.");
      if (savingsPercentage >= 20) list.push("🎉 Вы откладываете более 20%!");
      if (totalDebt > 0) list.push(`📋 Откладывайте ${currency}${Math.round(allocation.dailyDebtPayment)} в день на долги.`);
    } else {
      if (monthlyExpenses > monthlyIncome) list.push("⚠️ Expenses exceed income!");
      if (savingsPercentage < 10 && savingsPercentage >= 0) list.push("💡 Try to save at least 20% of income.");
      if (savingsPercentage >= 20) list.push("🎉 You're saving over 20%!");
      if (totalDebt > 0) list.push(`📋 Set aside ${currency}${Math.round(allocation.dailyDebtPayment)}/day for debt payments.`);
    }
    return list;
  }, [monthlyExpenses, monthlyIncome, savingsPercentage, totalDebt, allocation, currency, language]);

  return (
    <FinanceContext.Provider value={{
      transactions, addTransaction, updateTransaction, removeTransaction,
      monthlyIncome, monthlyExpenses, savings, savingsPercentage,
      dailyAverage, remainingBudget, projectedSavings3m, expensesByCategory, monthlyBalanceData,
      healthScore, insights,
      totalsByCurrency,
      debts, totalDebt, addDebt, removeDebt, payDebt, updateDebt,
      goals, totalGoalTarget, addGoal, removeGoal, addToGoal, updateGoal, setGoalArchived,
      recurringExpenses, totalRecurring, addRecurringExpense, removeRecurringExpense,
      allocation,
      habits, habitCategories, addHabitCategory, removeHabitCategory, addHabit, removeHabit, toggleHabit,
      diaryEntries, addDiaryEntry, saveDiaryEntry, removeDiaryEntry, updateDiaryEntry, toggleDiaryTask,
      learnedWords, markWordLearned, unmarkWordLearned, passedExams, markExamPassed,
      currency, setCurrency, language, setLanguage,
      categoryLabels, categoryEmojis: CATEGORY_EMOJIS, categoryColors: CATEGORY_COLORS, t,
      fmt: (n: number) => Math.round(n).toLocaleString('ru-RU', { maximumFractionDigits: 0 }),
      hiddenScreens, toggleScreenVisibility,
      dataLoaded, dataError, reloadData: loadAll,
      theme, setTheme,
      selectedMonth, selectedYear, setSelectedMonth, setSelectedYear, isCurrentMonth,
    }}>
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used within FinanceProvider");
  return ctx;
};
