import React, { createContext, useContext, useState, useMemo } from "react";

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

const CATEGORY_LABELS: Record<TransactionCategory, string> = {
  salary: "Salary",
  freelance: "Freelance",
  food: "Food & Drinks",
  transport: "Transport",
  entertainment: "Entertainment",
  shopping: "Shopping",
  bills: "Bills",
  health: "Health",
  education: "Education",
  other: "Other",
};

const CATEGORY_ICONS: Record<TransactionCategory, string> = {
  salary: "Briefcase",
  freelance: "Laptop",
  food: "UtensilsCrossed",
  transport: "Car",
  entertainment: "Gamepad2",
  shopping: "ShoppingBag",
  bills: "Receipt",
  health: "Heart",
  education: "GraduationCap",
  other: "MoreHorizontal",
};

const seedTransactions: Transaction[] = [
  { id: "1", title: "Monthly Salary", amount: 5200, type: "income", category: "salary", date: "2026-02-01" },
  { id: "2", title: "Freelance Project", amount: 1200, type: "income", category: "freelance", date: "2026-02-05" },
  { id: "3", title: "Grocery Shopping", amount: 156, type: "expense", category: "food", date: "2026-02-03" },
  { id: "4", title: "Uber Rides", amount: 48, type: "expense", category: "transport", date: "2026-02-04" },
  { id: "5", title: "Netflix & Spotify", amount: 28, type: "expense", category: "entertainment", date: "2026-02-01" },
  { id: "6", title: "New Shoes", amount: 120, type: "expense", category: "shopping", date: "2026-02-07" },
  { id: "7", title: "Electricity Bill", amount: 95, type: "expense", category: "bills", date: "2026-02-10" },
  { id: "8", title: "Gym Membership", amount: 50, type: "expense", category: "health", date: "2026-02-01" },
  { id: "9", title: "Online Course", amount: 35, type: "expense", category: "education", date: "2026-02-12" },
  { id: "10", title: "Restaurant Dinner", amount: 72, type: "expense", category: "food", date: "2026-02-14" },
  { id: "11", title: "Gas Station", amount: 65, type: "expense", category: "transport", date: "2026-02-15" },
  { id: "12", title: "Internet Bill", amount: 60, type: "expense", category: "bills", date: "2026-02-10" },
  { id: "13", title: "Bonus", amount: 800, type: "income", category: "salary", date: "2026-02-20" },
];

interface FinanceContextType {
  transactions: Transaction[];
  addTransaction: (tx: Omit<Transaction, "id">) => void;
  totalBalance: number;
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
  categoryLabels: Record<TransactionCategory, string>;
  categoryIcons: Record<TransactionCategory, string>;
}

const CATEGORY_COLORS: Record<TransactionCategory, string> = {
  food: "hsl(160, 84%, 39%)",
  transport: "hsl(200, 80%, 50%)",
  entertainment: "hsl(280, 70%, 55%)",
  shopping: "hsl(38, 92%, 50%)",
  bills: "hsl(0, 72%, 51%)",
  health: "hsl(340, 70%, 55%)",
  education: "hsl(210, 70%, 55%)",
  salary: "hsl(160, 84%, 39%)",
  freelance: "hsl(180, 60%, 45%)",
  other: "hsl(220, 10%, 50%)",
};

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [transactions, setTransactions] = useState<Transaction[]>(seedTransactions);

  const addTransaction = (tx: Omit<Transaction, "id">) => {
    setTransactions((prev) => [
      { ...tx, id: Date.now().toString() },
      ...prev,
    ]);
  };

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  const monthlyTxs = useMemo(
    () =>
      transactions.filter((t) => {
        const d = new Date(t.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      }),
    [transactions, currentMonth, currentYear]
  );

  const monthlyIncome = useMemo(() => monthlyTxs.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0), [monthlyTxs]);
  const monthlyExpenses = useMemo(() => monthlyTxs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0), [monthlyTxs]);
  const savings = monthlyIncome - monthlyExpenses;
  const savingsPercentage = monthlyIncome > 0 ? (savings / monthlyIncome) * 100 : 0;
  const totalBalance = 12450 + savings; // base + current month

  const dayOfMonth = now.getDate();
  const dailyAverage = dayOfMonth > 0 ? monthlyExpenses / dayOfMonth : 0;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const remainingBudget = monthlyIncome - monthlyExpenses - dailyAverage * (daysInMonth - dayOfMonth);
  const projectedSavings3m = savings * 3;

  const expensesByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthlyTxs
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        map[t.category] = (map[t.category] || 0) + t.amount;
      });
    return Object.entries(map).map(([key, value]) => ({
      name: CATEGORY_LABELS[key as TransactionCategory],
      value,
      fill: CATEGORY_COLORS[key as TransactionCategory] || "hsl(220,10%,50%)",
    }));
  }, [monthlyTxs]);

  const monthlyBalanceData = useMemo(() => {
    const months = ["Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];
    const data = [
      { month: "Sep", balance: 9800, income: 5000, expenses: 3200 },
      { month: "Oct", balance: 10200, income: 5200, expenses: 3500 },
      { month: "Nov", balance: 10800, income: 5100, expenses: 3300 },
      { month: "Dec", balance: 11200, income: 5500, expenses: 4000 },
      { month: "Jan", balance: 12450, income: 5200, expenses: 3800 },
      { month: "Feb", balance: totalBalance, income: monthlyIncome, expenses: monthlyExpenses },
    ];
    return data;
  }, [totalBalance, monthlyIncome, monthlyExpenses]);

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
    if (monthlyExpenses > monthlyIncome) list.push("⚠️ Your expenses exceed your income this month!");
    if (savingsPercentage < 10 && savingsPercentage >= 0) list.push("💡 Try to save at least 20% of your income.");
    if (savingsPercentage >= 20) list.push("🎉 Great job! You're saving over 20% of your income.");
    if (projectedSavings3m > 0) list.push(`📈 At this rate, you'll save $${projectedSavings3m.toLocaleString()} in 3 months.`);
    else list.push("📉 You're projected to lose money over the next 3 months.");
    return list;
  }, [monthlyExpenses, monthlyIncome, savingsPercentage, projectedSavings3m]);

  return (
    <FinanceContext.Provider
      value={{
        transactions,
        addTransaction,
        totalBalance,
        monthlyIncome,
        monthlyExpenses,
        savings,
        savingsPercentage,
        dailyAverage,
        remainingBudget,
        projectedSavings3m,
        expensesByCategory,
        monthlyBalanceData,
        healthScore,
        insights,
        categoryLabels: CATEGORY_LABELS,
        categoryIcons: CATEGORY_ICONS,
      }}
    >
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error("useFinance must be used within FinanceProvider");
  return ctx;
};
