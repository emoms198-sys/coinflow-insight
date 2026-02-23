import React, { createContext, useContext, useState, useMemo, useCallback } from "react";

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
}

export interface Debt {
  id: string;
  title: string;
  totalAmount: number;
  paidAmount: number;
}

export interface MonthlyExpense {
  id: string;
  title: string;
  amount: number;
  category: TransactionCategory;
}

export interface Habit {
  id: string;
  title: string;
  time: string;
  durationMinutes: number;
  completedDates: string[];
}

export interface DiaryEntry {
  id: string;
  text: string;
  date: string;
}

export type Currency = "$" | "₽" | "€" | "£" | "¥";
export type Language = "ru" | "en";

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

const CATEGORY_ICONS: Record<TransactionCategory, string> = {
  salary: "Briefcase", freelance: "Laptop", food: "UtensilsCrossed",
  transport: "Car", entertainment: "Gamepad2", shopping: "ShoppingBag",
  bills: "Receipt", health: "Heart", education: "GraduationCap", other: "MoreHorizontal",
};

const CATEGORY_COLORS: Record<TransactionCategory, string> = {
  food: "hsl(160, 84%, 39%)", transport: "hsl(200, 80%, 50%)",
  entertainment: "hsl(280, 70%, 55%)", shopping: "hsl(38, 92%, 50%)",
  bills: "hsl(0, 72%, 51%)", health: "hsl(340, 70%, 55%)",
  education: "hsl(210, 70%, 55%)", salary: "hsl(160, 84%, 39%)",
  freelance: "hsl(180, 60%, 45%)", other: "hsl(220, 10%, 50%)",
};

const seedTransactions: Transaction[] = [
  { id: "1", title: "Зарплата за месяц", amount: 5200, type: "income", category: "salary", date: "2026-02-01" },
  { id: "2", title: "Фриланс проект", amount: 1200, type: "income", category: "freelance", date: "2026-02-05" },
  { id: "3", title: "Продукты", amount: 156, type: "expense", category: "food", date: "2026-02-03" },
  { id: "4", title: "Такси", amount: 48, type: "expense", category: "transport", date: "2026-02-04" },
  { id: "5", title: "Netflix и Spotify", amount: 28, type: "expense", category: "entertainment", date: "2026-02-01" },
  { id: "6", title: "Новая обувь", amount: 120, type: "expense", category: "shopping", date: "2026-02-07" },
  { id: "7", title: "Электричество", amount: 95, type: "expense", category: "bills", date: "2026-02-10" },
  { id: "8", title: "Абонемент в зал", amount: 50, type: "expense", category: "health", date: "2026-02-01" },
  { id: "9", title: "Онлайн курс", amount: 35, type: "expense", category: "education", date: "2026-02-12" },
  { id: "10", title: "Ужин в ресторане", amount: 72, type: "expense", category: "food", date: "2026-02-14" },
  { id: "11", title: "Заправка", amount: 65, type: "expense", category: "transport", date: "2026-02-15" },
  { id: "12", title: "Интернет", amount: 60, type: "expense", category: "bills", date: "2026-02-10" },
  { id: "13", title: "Премия", amount: 800, type: "income", category: "salary", date: "2026-02-20" },
];

interface FinanceContextType {
  // Transactions
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id">) => void;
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
  // Debts
  debts: Debt[];
  totalDebt: number;
  addDebt: (title: string, amount: number) => void;
  removeDebt: (id: string) => void;
  payDebt: (id: string, amount: number) => void;
  // Monthly expenses
  recurringExpenses: MonthlyExpense[];
  totalRecurring: number;
  addRecurringExpense: (title: string, amount: number, category: TransactionCategory) => void;
  removeRecurringExpense: (id: string) => void;
  // Allocation
  allocation: { forRecurring: number; forDebts: number; forPocket: number; recommendedDebtPayment: number };
  // Habits
  habits: Habit[];
  addHabit: (title: string, time: string, durationMinutes: number) => void;
  removeHabit: (id: string) => void;
  toggleHabit: (id: string) => string | null; // returns congratulation message or null
  // Diary
  diaryEntries: DiaryEntry[];
  addDiaryEntry: (text: string) => void;
  removeDiaryEntry: (id: string) => void;
  // Settings
  currency: Currency;
  setCurrency: (c: Currency) => void;
  language: Language;
  setLanguage: (l: Language) => void;
  categoryLabels: Record<TransactionCategory, string>;
  categoryIcons: Record<TransactionCategory, string>;
  categoryColors: Record<TransactionCategory, string>;
  t: (ru: string, en: string) => string;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [transactions, setTransactions] = useState<Transaction[]>(seedTransactions);
  const [debts, setDebts] = useState<Debt[]>([
    { id: "d1", title: "Кредит на машину", totalAmount: 5000, paidAmount: 1200 },
    { id: "d2", title: "Долг другу", totalAmount: 800, paidAmount: 0 },
  ]);
  const [recurringExpenses, setRecurringExpenses] = useState<MonthlyExpense[]>([
    { id: "r1", title: "Аренда квартиры", amount: 1500, category: "bills" },
    { id: "r2", title: "Интернет", amount: 60, category: "bills" },
  ]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [diaryEntries, setDiaryEntries] = useState<DiaryEntry[]>([]);
  const [currency, setCurrency] = useState<Currency>("$");
  const [language, setLanguage] = useState<Language>("ru");

  const t = useCallback((ru: string, en: string) => language === "ru" ? ru : en, [language]);
  const categoryLabels = CATEGORY_LABELS[language];

  const addTransaction = (tx: Omit<Transaction, "id">) => {
    setTransactions((prev) => [{ ...tx, id: Date.now().toString() }, ...prev]);
  };

  // Debts
  const totalDebt = useMemo(() => debts.reduce((s, d) => s + (d.totalAmount - d.paidAmount), 0), [debts]);
  const addDebt = (title: string, amount: number) => {
    setDebts((prev) => [...prev, { id: Date.now().toString(), title, totalAmount: amount, paidAmount: 0 }]);
  };
  const removeDebt = (id: string) => setDebts((prev) => prev.filter((d) => d.id !== id));
  const payDebt = (id: string, amount: number) => {
    setDebts((prev) =>
      prev.map((d) =>
        d.id === id ? { ...d, paidAmount: Math.min(d.totalAmount, d.paidAmount + amount) } : d
      )
    );
  };

  // Recurring
  const totalRecurring = useMemo(() => recurringExpenses.reduce((s, e) => s + e.amount, 0), [recurringExpenses]);
  const addRecurringExpense = (title: string, amount: number, category: TransactionCategory) => {
    setRecurringExpenses((prev) => [...prev, { id: Date.now().toString(), title, amount, category }]);
  };
  const removeRecurringExpense = (id: string) => setRecurringExpenses((prev) => prev.filter((e) => e.id !== id));

  // Habits
  const addHabit = (title: string, time: string, durationMinutes: number) => {
    setHabits((prev) => [...prev, { id: Date.now().toString(), title, time, durationMinutes, completedDates: [] }]);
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

  // Diary
  const addDiaryEntry = (text: string) => {
    setDiaryEntries((prev) => [
      { id: Date.now().toString(), text, date: new Date().toISOString() },
      ...prev,
    ]);
  };
  const removeDiaryEntry = (id: string) => setDiaryEntries((prev) => prev.filter((e) => e.id !== id));

  // Monthly calculations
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

  // Allocation: how to distribute income
  const allocation = useMemo(() => {
    const forRecurring = totalRecurring;
    const recommendedDebtPayment = totalDebt > 0 ? Math.min(totalDebt, monthlyIncome * 0.1) : 0;
    const forDebts = recommendedDebtPayment;
    const forPocket = Math.max(0, monthlyIncome - forRecurring - forDebts - monthlyExpenses);
    return { forRecurring, forDebts, forPocket, recommendedDebtPayment };
  }, [totalRecurring, totalDebt, monthlyIncome, monthlyExpenses]);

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

  const monthlyBalanceData = useMemo(() => [
    { month: language === "ru" ? "Сен" : "Sep", balance: 9800, income: 5000, expenses: 3200 },
    { month: language === "ru" ? "Окт" : "Oct", balance: 10200, income: 5200, expenses: 3500 },
    { month: language === "ru" ? "Ноя" : "Nov", balance: 10800, income: 5100, expenses: 3300 },
    { month: language === "ru" ? "Дек" : "Dec", balance: 11200, income: 5500, expenses: 4000 },
    { month: language === "ru" ? "Янв" : "Jan", balance: 12450, income: 5200, expenses: 3800 },
    { month: language === "ru" ? "Фев" : "Feb", balance: 12450 + savings, income: monthlyIncome, expenses: monthlyExpenses },
  ], [savings, monthlyIncome, monthlyExpenses, language]);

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
      if (totalDebt > 0) list.push(`📋 Рекомендуется выделить ${currency}${allocation.recommendedDebtPayment.toFixed(0)} на долги.`);
    } else {
      if (monthlyExpenses > monthlyIncome) list.push("⚠️ Expenses exceed income!");
      if (savingsPercentage < 10 && savingsPercentage >= 0) list.push("💡 Try to save at least 20% of income.");
      if (savingsPercentage >= 20) list.push("🎉 You're saving over 20%!");
      if (totalDebt > 0) list.push(`📋 Recommend ${currency}${allocation.recommendedDebtPayment.toFixed(0)} for debt payments.`);
    }
    return list;
  }, [monthlyExpenses, monthlyIncome, savingsPercentage, totalDebt, allocation, currency, language]);

  return (
    <FinanceContext.Provider value={{
      transactions, addTransaction, monthlyIncome, monthlyExpenses, savings, savingsPercentage,
      dailyAverage, remainingBudget, projectedSavings3m, expensesByCategory, monthlyBalanceData,
      healthScore, insights,
      debts, totalDebt, addDebt, removeDebt, payDebt,
      recurringExpenses, totalRecurring, addRecurringExpense, removeRecurringExpense,
      allocation,
      habits, addHabit, removeHabit, toggleHabit,
      diaryEntries, addDiaryEntry, removeDiaryEntry,
      currency, setCurrency, language, setLanguage,
      categoryLabels, categoryIcons: CATEGORY_ICONS, categoryColors: CATEGORY_COLORS, t,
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
