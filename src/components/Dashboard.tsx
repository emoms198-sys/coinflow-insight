import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Settings as SettingsIcon, Lightbulb, Target, CalendarDays, Wallet, Coins, Trophy, Download, ChevronLeft, ChevronRight, Bot } from "lucide-react";
import Achievements from "./Achievements";
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { useFinance } from "@/contexts/FinanceContext";
import StatCard from "./StatCard";
import DebtManager from "./DebtManager";
import MonthlyExpenses from "./MonthlyExpenses";
import SettingsComponent from "./Settings";
import AddOperationDialog from "./AddOperationDialog";
import TransactionEditor from "./TransactionEditor";
import { downloadCsv } from "@/lib/csvExport";
import { openAiChat } from "@/lib/aiChatBridge";

const Dashboard = () => {
  const {
    monthlyIncome, monthlyExpenses, savings, savingsPercentage, insights,
    dailyAverage, allocation, currency, t, fmt,
    expensesByCategory, monthlyBalanceData, healthScore,
    transactions, debts, categoryLabels,
    selectedMonth, selectedYear, setSelectedMonth, setSelectedYear, isCurrentMonth,
    totalsByCurrency,
  } = useFinance();
  const [showSettings, setShowSettings] = useState(false);
  const [editType, setEditType] = useState<"income" | "expense" | null>(null);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showSavingsDetail, setShowSavingsDetail] = useState(false);
  

  if (showSettings) return <SettingsComponent onClose={() => setShowSettings(false)} />;
  if (showAchievements) return <Achievements onClose={() => setShowAchievements(false)} />;

  const scoreColor = healthScore >= 70 ? "text-income" : healthScore >= 40 ? "text-warning" : "text-expense";

  return (
    <div className="px-5 pt-8 pb-28 max-w-md mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground font-medium">{t("Добрый день", "Good day")}</p>
          <h1 className="text-xl font-bold text-foreground mt-0.5">{t("Обзор финансов", "Finance Overview")}</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setShowAchievements(true)} className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground">
            <Trophy size={20} />
          </button>
          <button onClick={() => setShowSettings(true)} className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground">
            <SettingsIcon size={20} />
          </button>
        </div>
      </div>

      {/* Month Selector */}
      <div className="flex items-center justify-between card-glass p-3 rounded-2xl">
        <button
          onClick={() => {
            if (selectedMonth === 0) {
              setSelectedMonth(11);
              setSelectedYear(selectedYear - 1);
            } else {
              setSelectedMonth(selectedMonth - 1);
            }
          }}
          className="p-1.5 rounded-xl bg-secondary text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="text-center">
          <p className="text-sm font-bold text-foreground capitalize">
            {new Date(selectedYear, selectedMonth).toLocaleDateString(
              t("ru-RU", "en-US"),
              { month: "long", year: "numeric" }
            )}
          </p>
          {!isCurrentMonth && (
            <button
              onClick={() => {
                const now = new Date();
                setSelectedMonth(now.getMonth());
                setSelectedYear(now.getFullYear());
              }}
              className="text-[10px] text-primary font-semibold mt-0.5"
            >
              {t("← Текущий месяц", "← Current month")}
            </button>
          )}
        </div>
        <button
          onClick={() => {
            if (isCurrentMonth) return;
            if (selectedMonth === 11) {
              setSelectedMonth(0);
              setSelectedYear(selectedYear + 1);
            } else {
              setSelectedMonth(selectedMonth + 1);
            }
          }}
          className={`p-1.5 rounded-xl bg-secondary ${isCurrentMonth ? "text-muted-foreground/30 cursor-not-allowed" : "text-muted-foreground hover:text-foreground"}`}
        >
          <ChevronRight size={18} />
        </button>
      </div>

      {/* Debts & Goals Section */}
      <DebtManager />

      {/* Ask AI (opens AI Chat with prefilled prompt) */}
      <button
        onClick={() => openAiChat("Проанализируй мои финансы")}
        className="w-full card-glass p-3.5 flex items-center gap-3 border border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors"
      >
        <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center"><Bot size={18} className="text-primary" /></div>
        <div className="flex-1 text-left">
          <p className="text-sm font-bold text-foreground">{t("Спросить AI", "Ask AI")}</p>
          <p className="text-[11px] text-muted-foreground">{t("Полный анализ финансов в AI Чате", "Full finance analysis in AI Chat")}</p>
        </div>
      </button>

      {/* Stats Grid - clickable */}
      <div className="flex gap-3">
        <div className="flex-1 cursor-pointer" onClick={() => setEditType("income")}>
          <StatCard label={t("Доходы", "Income")} value={`${currency}${fmt(monthlyIncome)}`} change={0} variant="income" />
        </div>
        <div className="flex-1 cursor-pointer" onClick={() => setEditType("expense")}>
          <StatCard label={t("Расходы", "Expenses")} value={`${currency}${fmt(monthlyExpenses)}`} change={0} variant="expense" />
        </div>
        <div className="flex-1 cursor-pointer" onClick={() => setShowSavingsDetail(true)}>
          <StatCard label={t("Накопления", "Savings")} value={`${currency}${fmt(savings)}`} change={savingsPercentage} />
        </div>
      </div>

      {/* Per-currency breakdown */}
      {totalsByCurrency.length > 1 && (
        <div className="card-glass p-4 space-y-3">
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider">
            {t("По валютам", "By Currency")}
          </p>
          <div className="space-y-2">
            {totalsByCurrency.map((row) => (
              <div key={row.currency} className="flex items-center gap-2 text-xs">
                <span className="w-9 shrink-0 font-bold text-foreground">{row.currency}</span>
                <div className="flex-1 grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[9px] text-muted-foreground uppercase">{t("Доход", "Income")}</p>
                    <p className="font-semibold text-income truncate">{row.currency}{fmt(row.income)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-muted-foreground uppercase">{t("Расход", "Expense")}</p>
                    <p className="font-semibold text-expense truncate">{row.currency}{fmt(row.expenses)}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-muted-foreground uppercase">{t("Накоп.", "Savings")}</p>
                    <p className={`font-semibold truncate ${row.savings >= 0 ? "text-income" : "text-expense"}`}>{row.currency}{fmt(row.savings)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}


      {/* Add Operation */}
      <AddOperationDialog />


      {/* Savings Detail Modal */}
      <AnimatePresence>
        {showSavingsDetail && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowSavingsDetail(false)}>
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-md bg-card rounded-2xl p-5 space-y-4 max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-foreground">{t("Детали накоплений", "Savings Details")}</h3>
                <button onClick={() => setShowSavingsDetail(false)} className="text-muted-foreground text-xl">✕</button>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center p-3 bg-secondary rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("Доход за месяц", "Monthly Income")}</span>
                  <span className="text-sm font-bold text-income">{currency}{fmt(monthlyIncome)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-secondary rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("Расход за месяц", "Monthly Expenses")}</span>
                  <span className="text-sm font-bold text-expense">{currency}{fmt(monthlyExpenses)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-secondary rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("Накопления", "Savings")}</span>
                  <span className={`text-sm font-bold ${savings >= 0 ? "text-income" : "text-expense"}`}>{currency}{fmt(savings)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-secondary rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("% от дохода", "% of Income")}</span>
                  <span className="text-sm font-bold text-foreground">{savingsPercentage.toFixed(1)}%</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-primary/10 rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("Среднее/день", "Avg/day")}</span>
                  <span className="text-sm font-bold text-primary">{currency}{fmt(dailyAverage)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-primary/10 rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("На долги/день", "Debts/day")}</span>
                  <span className="text-sm font-bold text-expense">{currency}{fmt(allocation.dailyDebtPayment)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-primary/10 rounded-xl">
                  <span className="text-sm text-muted-foreground">{t("На цели/день", "Goals/day")}</span>
                  <span className="text-sm font-bold text-warning">{currency}{fmt(allocation.dailyGoalPayment)}</span>
                </div>
                <div className="flex justify-between items-center p-3 bg-primary/10 rounded-xl border border-primary/20">
                  <span className="text-sm font-semibold text-foreground">{t("Итого откладывать/день", "Total save/day")}</span>
                  <span className="text-sm font-bold text-primary">{currency}{fmt(allocation.dailyTotal)}</span>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Monthly Expenses */}
      <MonthlyExpenses />

      {/* Allocation Summary */}
      <div className="card-glass p-4 space-y-2">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
          {t("Распределение бюджета", "Budget Allocation")}
        </p>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground flex items-center gap-1.5"><Wallet size={12} /> {t("На ежемесячные", "Monthly bills")}</span>
          <span className="font-semibold text-foreground">{currency}{fmt(allocation.forRecurring)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground flex items-center gap-1.5"><Coins size={12} /> {t("На долги/день", "Debts/day")}</span>
          <span className="font-semibold text-expense">{currency}{fmt(allocation.dailyDebtPayment)}</span>
        </div>
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground flex items-center gap-1.5"><Target size={12} /> {t("На цели/день", "Goals/day")}</span>
          <span className="font-semibold text-warning">{currency}{fmt(allocation.dailyGoalPayment)}</span>
        </div>
        <div className="flex items-center justify-between text-xs pt-1 border-t border-border">
          <span className="text-muted-foreground flex items-center gap-1.5"><CalendarDays size={12} /> {t("Итого/день", "Total/day")}</span>
          <span className="font-semibold text-foreground">{currency}{fmt(allocation.dailyTotal)}</span>
        </div>
      </div>



      {/* Insights */}
      {insights.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 mb-1">
            <Lightbulb size={14} className="text-warning" />
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("Умные подсказки", "Smart Insights")}</p>
          </div>
          {insights.map((insight, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 + i * 0.1 }} className="card-glass p-3 text-xs text-secondary-foreground leading-relaxed">
              {insight}
            </motion.div>
          ))}
        </div>
      )}

      {/* Analytics */}
      <div className="space-y-4">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
          className="card-glass-highlight p-5 text-center">
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-2">
            {t("Индекс финансового здоровья", "Financial Health Score")}
          </p>
          <p className={`text-5xl font-extrabold ${scoreColor}`}>{healthScore}</p>
        </motion.div>

        {expensesByCategory.length > 0 && (
          <div className="card-glass p-5">
            <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-4">
              {t("Расходы по категориям", "Expenses by Category")}
            </p>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expensesByCategory} cx="50%" cy="50%" innerRadius={50} outerRadius={80} paddingAngle={3} dataKey="value" stroke="none">
                    {expensesByCategory.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
              {expensesByCategory.map((entry) => (
                <div key={entry.name} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.fill }} />
                  <span className="text-[10px] text-muted-foreground">{entry.name}</span>
                  <span className="text-[10px] font-semibold text-foreground">{currency}{entry.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card-glass p-5">
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-4">
            {t("Тренд баланса", "Balance Trend")}
          </p>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={monthlyBalanceData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 12%, 18%)" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(220, 10%, 55%)" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(220, 10%, 55%)" }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={{
                  backgroundColor: "hsl(220, 15%, 10%)",
                  border: "1px solid hsl(220, 12%, 18%)",
                  borderRadius: "12px",
                  fontSize: "11px",
                }} />
                <Line type="monotone" dataKey="balance" stroke="hsl(160, 84%, 39%)" strokeWidth={2} dot={{ r: 3, fill: "hsl(160, 84%, 39%)" }} />
                <Line type="monotone" dataKey="income" stroke="hsl(200, 80%, 50%)" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
                <Line type="monotone" dataKey="expenses" stroke="hsl(0, 72%, 51%)" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Transaction Editor Modal */}
      {/* Export CSV */}
      <button
        onClick={() => {
          const headers = [t("Дата", "Date"), t("Тип", "Type"), t("Категория", "Category"), t("Сумма", "Amount"), t("Описание", "Description")];
          const rows = transactions.map((tx) => [
            tx.date,
            tx.type === "income" ? t("Доход", "Income") : t("Расход", "Expense"),
            categoryLabels[tx.category] || tx.category,
            tx.amount,
            tx.title,
          ]);
          debts.forEach((d) => {
            rows.push([d.dueDate, t("Долг", "Debt"), d.title, d.totalAmount - d.paidAmount, `${t("Оплачено", "Paid")}: ${fmt(d.paidAmount)}`]);
          });
          downloadCsv("finances.csv", headers, rows);
        }}
        className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs"
      >
        <Download size={14} /> {t("📥 Экспорт финансов в CSV", "📥 Export finances to CSV")}
      </button>

      {/* Transaction Editor Modal */}
      <AnimatePresence>
        {editType && <TransactionEditor type={editType} onClose={() => setEditType(null)} />}
      </AnimatePresence>

      
    </div>
  );
};

export default Dashboard;
