import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from "react";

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
  scheduleType: "daily" | "weekly" | "monthly";
  monthDays: number[];
}

export interface DiaryEntry {
  id: string;
  text: string;
  date: string;
}

export type Currency = "$" | "₽" | "€" | "£" | "¥";
export type Language = "ru" | "en";
export type AppTheme = "dark" | "light" | "purple" | "blue" | "cyan";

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

export type Screen = "dashboard" | "habits" | "english" | "diary";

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
  insights: string[];
  debts: Debt[];
  totalDebt: number;
  addDebt: (title: string, amount: number, dueDate: string) => void;
  removeDebt: (id: string) => void;
  payDebt: (id: string, amount: number) => void;
  goals: SavingsGoal[];
  totalGoalTarget: number;
  addGoal: (title: string, targetAmount: number, dueDate?: string) => void;
  removeGoal: (id: string) => void;
  addToGoal: (id: string, amount: number) => void;
  recurringExpenses: MonthlyExpense[];
  totalRecurring: number;
  addRecurringExpense: (title: string, amount: number, category: TransactionCategory) => void;
  removeRecurringExpense: (id: string) => void;
  allocation: { forRecurring: number; forDebts: number; forGoals: number; dailyTotal: number; recommendedDebtPayment: number; dailyDebtPayment: number; dailyGoalPayment: number };
  habits: Habit[];
  habitCategories: HabitCategory[];
  addHabitCategory: (name: string) => void;
  removeHabitCategory: (id: string) => void;
  addHabit: (h: Omit<Habit, "id" | "completedDates">) => void;
  removeHabit: (id: string) => void;
  toggleHabit: (id: string) => string | null;
  diaryEntries: DiaryEntry[];
  addDiaryEntry: (text: string) => void;
  removeDiaryEntry: (id: string) => void;
  updateDiaryEntry: (id: string, text: string) => void;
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
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [transactions, setTransactions] = useState<Transaction[]>(() => loadJSON("fin_transactions", []));
  const [debts, setDebts] = useState<Debt[]>(() => loadJSON("fin_debts", []));
  const [goals, setGoals] = useState<SavingsGoal[]>(() => loadJSON("fin_goals", []));
  const [recurringExpenses, setRecurringExpenses] = useState<MonthlyExpense[]>(() => loadJSON("fin_recurring", []));
  const [habits, setHabits] = useState<Habit[]>(() => loadJSON("fin_habits", []));
  const [habitCategories, setHabitCategories] = useState<HabitCategory[]>(() => loadJSON("fin_habit_cats", []));
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>(() => loadJSON("fin_diary", []));
  const [learnedWords, setLearnedWords] = useState<string[]>(() => loadJSON("fin_learned_words", []));
  const [passedExams, setPassedExams] = useState<string[]>(() => loadJSON("fin_passed_exams", []));
  const [currency, setCurrencyState] = useState<Currency>(() => loadJSON("fin_currency", "$"));
  const [language, setLanguageState] = useState<Language>(() => loadJSON("fin_language", "ru"));
  const [hiddenScreens, setHiddenScreens] = useState<Screen[]>(() => loadJSON("fin_hidden_screens", []));
  const [theme, setThemeState] = useState<AppTheme>(() => loadJSON("fin_theme", "dark"));

  useEffect(() => { saveJSON("fin_transactions", transactions); }, [transactions]);
  useEffect(() => { saveJSON("fin_debts", debts); }, [debts]);
  useEffect(() => { saveJSON("fin_goals", goals); }, [goals]);
  useEffect(() => { saveJSON("fin_recurring", recurringExpenses); }, [recurringExpenses]);
  useEffect(() => { saveJSON("fin_habits", habits); }, [habits]);
  useEffect(() => { saveJSON("fin_habit_cats", habitCategories); }, [habitCategories]);
  useEffect(() => { saveJSON("fin_diary", diaryEntries); }, [diaryEntries]);
  useEffect(() => { saveJSON("fin_learned_words", learnedWords); }, [learnedWords]);
  useEffect(() => { saveJSON("fin_passed_exams", passedExams); }, [passedExams]);
  useEffect(() => { saveJSON("fin_currency", currency); }, [currency]);
  useEffect(() => { saveJSON("fin_language", language); }, [language]);
  useEffect(() => { saveJSON("fin_hidden_screens", hiddenScreens); }, [hiddenScreens]);
  useEffect(() => { saveJSON("fin_theme", theme); document.documentElement.setAttribute("data-theme", theme); }, [theme]);
  useEffect(() => { document.documentElement.setAttribute("data-theme", theme); }, []);

  const setTheme = (t: AppTheme) => setThemeState(t);

  const toggleScreenVisibility = (screen: Screen) => {
    setHiddenScreens((prev) => prev.includes(screen) ? prev.filter((s) => s !== screen) : [...prev, screen]);
  };

  const setCurrency = (c: Currency) => setCurrencyState(c);
  const setLanguage = (l: Language) => setLanguageState(l);
  const t = useCallback((ru: string, en: string) => language === "ru" ? ru : en, [language]);
  const categoryLabels = CATEGORY_LABELS[language];

  const addTransaction = (tx: Omit<Transaction, "id">) => {
    setTransactions((prev) => [{ ...tx, id: Date.now().toString() }, ...prev]);
  };
  const updateTransaction = (id: string, updates: Partial<Omit<Transaction, "id">>) => {
    setTransactions((prev) => prev.map((tx) => tx.id === id ? { ...tx, ...updates } : tx));
  };
  const removeTransaction = (id: string) => {
    setTransactions((prev) => prev.filter((tx) => tx.id !== id));
  };

  const totalDebt = useMemo(() => debts.reduce((s, d) => s + (d.totalAmount - d.paidAmount), 0), [debts]);
  const addDebt = (title: string, amount: number, dueDate: string) => {
    setDebts((prev) => [...prev, { id: Date.now().toString(), title, totalAmount: amount, paidAmount: 0, dueDate }]);
  };
  const removeDebt = (id: string) => setDebts((prev) => prev.filter((d) => d.id !== id));
  const payDebt = (id: string, amount: number) => {
    setDebts((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, paidAmount: Math.min(d.totalAmount, d.paidAmount + amount) } : d
      )
    );
  };

  // Goals
  const totalGoalTarget = useMemo(() => goals.reduce((s, g) => s + (g.targetAmount - g.savedAmount), 0), [goals]);
  const addGoal = (title: string, targetAmount: number, dueDate?: string) => {
    setGoals((prev) => [...prev, { id: Date.now().toString(), title, targetAmount, savedAmount: 0, dueDate }]);
  };
  const removeGoal = (id: string) => setGoals((prev) => prev.filter((g) => g.id !== id));
  const addToGoal = (id: string, amount: number) => {
    setGoals((prev) => prev.map((g) => g.id === id ? { ...g, savedAmount: Math.min(g.targetAmount, g.savedAmount + amount) } : g));
  };

  const totalRecurring = useMemo(() => recurringExpenses.reduce((s, e) => s + e.amount, 0), [recurringExpenses]);
  const addRecurringExpense = (title: string, amount: number, category: TransactionCategory) => {
    setRecurringExpenses((prev) => [...prev, { id: Date.now().toString(), title, amount, category }]);
  };
  const removeRecurringExpense = (id: string) => setRecurringExpenses((prev) => prev.filter((e) => e.id !== id));

  const addHabitCategory = (name: string) => {
    setHabitCategories((prev) => [...prev, { id: Date.now().toString(), name }]);
  };
  const removeHabitCategory = (id: string) => setHabitCategories((prev) => prev.filter((c) => c.id !== id));

  const addHabit = (h: Omit<Habit, "id" | "completedDates">) => {
    setHabits((prev) => [...prev, { ...h, id: Date.now().toString(), completedDates: [] }]);
  };
  const removeHabit = (id: string) => setHabits((prev) => prev.filter((h) => h.id !== id));
  const toggleHabit = (id: string): string | null => {
    const today = new Date().toISOString().split("T")[0];
    let message: string | null = null;
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const alreadyDone = h.completedDates.includes(today);
        if (!alreadyDone) {
          message = language === "ru"
            ? `🎉 Отлично! Вы выполнили "${h.title}"!`
            : `🎉 Great! You completed "${h.title}"!`;
          return { ...h, completedDates: [...h.completedDates, today] };
        }
        return { ...h, completedDates: h.completedDates.filter((d) => d !== today) };
      })
    );
    return message;
  };

  const addDiaryEntry = (text: string) => {
    setDiaryEntries((prev) => [
      { id: Date.now().toString(), text, date: new Date().toISOString() },
      ...prev,
    ]);
  };
  const removeDiaryEntry = (id: string) => setDiaryEntries((prev) => prev.filter((e) => e.id !== id));
  const updateDiaryEntry = (id: string, text: string) => {
    setDiaryEntries((prev) => prev.map((e) => e.id === id ? { ...e, text } : e));
  };

  const markWordLearned = (word: string) => {
    setLearnedWords((prev) => prev.includes(word) ? prev : [...prev, word]);
  };
  const unmarkWordLearned = (word: string) => {
    setLearnedWords((prev) => prev.filter((w) => w !== word));
  };
  const markExamPassed = (examKey: string) => {
    setPassedExams((prev) => prev.includes(examKey) ? prev : [...prev, examKey]);
  };

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const monthlyTxs = useMemo(
    () => transactions.filter((t) => {
      const d = new Date(t.date);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    }),
    [transactions, currentMonth, currentYear]
  );

  const monthlyIncome = useMemo(() => monthlyTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0), [monthlyTxs]);
  const monthlyExpenses = useMemo(() => monthlyTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0), [monthlyTxs]);
  const savings = monthlyIncome - monthlyExpenses;
  const savingsPercentage = monthlyIncome > 0 ? (savings / monthlyIncome) * 100 : 0;

  const dayOfMonth = now.getDate();
  const dailyAverage = dayOfMonth > 0 ? monthlyExpenses / dayOfMonth : 0;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const remainingBudget = monthlyIncome - monthlyExpenses - dailyAverage * (daysInMonth - dayOfMonth);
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
    const b = monthlyIncome - monthlyExpenses;
    return [
      { month: t("Фев", "Feb"), balance: b, income: monthlyIncome, expenses: monthlyExpenses },
    ];
  }, [monthlyIncome, monthlyExpenses, t]);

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
      debts, totalDebt, addDebt, removeDebt, payDebt,
      goals, totalGoalTarget, addGoal, removeGoal, addToGoal,
      recurringExpenses, totalRecurring, addRecurringExpense, removeRecurringExpense,
      allocation,
      habits, habitCategories, addHabitCategory, removeHabitCategory, addHabit, removeHabit, toggleHabit,
      diaryEntries, addDiaryEntry, removeDiaryEntry, updateDiaryEntry,
      learnedWords, markWordLearned, unmarkWordLearned, passedExams, markExamPassed,
      currency, setCurrency, language, setLanguage,
      categoryLabels, categoryEmojis: CATEGORY_EMOJIS, categoryColors: CATEGORY_COLORS, t,
      fmt: (n: number) => Math.round(n).toLocaleString('ru-RU', { maximumFractionDigits: 0 }),
      hiddenScreens, toggleScreenVisibility,
      theme, setTheme,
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
