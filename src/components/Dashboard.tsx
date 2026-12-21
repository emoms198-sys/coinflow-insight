import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lightbulb, Target, CalendarDays, Wallet, Coins, Download, ChevronLeft, ChevronRight, ArrowDownRight, ArrowUpRight, PiggyBank } from "lucide-react";
import ProfileScreen from "./profile/ProfileScreen";
import { ChatAvatar } from "./chat/ChatAvatar";
import { useMyProfile } from "@/hooks/useProfile";
import { getCover } from "@/lib/profile/covers";
import { CUBE_HOME_EVENT } from "@/lib/navigation";
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { useFinance } from "@/contexts/FinanceContext";
import FinanceSections from "./finance/FinanceSections";
import MonthlyExpenses from "./MonthlyExpenses";
import AddOperationDialog from "./AddOperationDialog";
import TransactionEditor from "./TransactionEditor";
import { downloadCsv } from "@/lib/csvExport";

const Dashboard = ({ startInProfile }: { startInProfile?: boolean }) => {
  const {
    monthlyIncome, monthlyExpenses, savings, savingsPercentage, insights,
    dailyAverage, allocation, currency, t, fmt, language,
    expensesByCategory, monthlyBalanceData, healthScore,
    transactions, debts, categoryLabels,
    selectedMonth, selectedYear, setSelectedMonth, setSelectedYear, isCurrentMonth,
    totalsByCurrency,
  } = useFinance();
  const [showProfile, setShowProfile] = useState(!!startInProfile);
  const { data: myProfile } = useMyProfile();
  const [editType, setEditType] = useState<"income" | "expense" | null>(null);
  const [showSavingsDetail, setShowSavingsDetail] = useState(false);
  

  // Tapping "Home" in the bottom navigation returns from the profile to the overview.
  useEffect(() => {
    const close = () => setShowProfile(false);
    window.addEventListener(CUBE_HOME_EVENT, close);
    return () => window.removeEventListener(CUBE_HOME_EVENT, close);
  }, []);

  if (showProfile) return <ProfileScreen onClose={() => setShowProfile(false)} />;

  const scoreColor = healthScore >= 70 ? "text-income" : healthScore >= 40 ? "text-warning" : "text-expense";

  const locale = language === "ru" ? "ru-RU" : "en-US";
  const cover = getCover(myProfile?.coverId);
  const hour = new Date().getHours();
  const greeting = hour < 5 ? t("Доброй ночи", "Good night") : hour < 12 ? t("Доброе утро", "Good morning") : hour < 18 ? t("Добрый день", "Good afternoon") : t("Добрый вечер", "Good evening");
  const firstName = (myProfile?.fullName || "").trim().split(/\s+/)[0];
  const ring = 2 * Math.PI * 34;
  const shiftMonth = (step: number) => {
    const date = new Date(selectedYear, selectedMonth + step, 1);
    setSelectedMonth(date.getMonth());
    setSelectedYear(date.getFullYear());
  };
  const tiles = [
    { id: "income", icon: ArrowUpRight, label: t("Доходы", "Income"), value: monthlyIncome, onClick: () => setEditType("income"), tone: "text-income" },
    { id: "expense", icon: ArrowDownRight, label: t("Расходы", "Expenses"), value: monthlyExpenses, onClick: () => setEditType("expense"), tone: "text-expense" },
    { id: "savings", icon: PiggyBank, label: t("Накопления", "Savings"), value: savings, onClick: () => setShowSavingsDetail(true), tone: "text-gold" },
  ];

  return (
    <div className="mx-auto max-w-md pb-28" data-testid="home-screen">
      {/* Command centre: the same photograph, glass and accents as the profile */}
      <div className="relative overflow-hidden rounded-b-[2rem] shadow-2xl" data-testid="home-hero">
        <div className="absolute inset-0 bg-photo" />
        {myProfile && <img src={cover.src} alt="" data-testid="home-cover" data-cover={cover.id} className="absolute inset-0 h-full w-full object-cover animate-cover-drift" />}
        <div className="absolute inset-0 bg-gradient-to-b from-photo/70 via-photo/35 to-photo/90" />

        <div className="relative px-5 pb-5 pt-8 text-photo-foreground">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-photo-foreground/75">{greeting}{firstName ? `, ${firstName}` : ""}</p>
              <h1 className="mt-0.5 text-2xl font-bold leading-tight">{t("Обзор финансов", "Finance Overview")}</h1>
            </div>
            <button
              onClick={() => setShowProfile(true)}
              aria-label={t("Профиль", "Profile")}
              data-testid="open-profile"
              className="relative shrink-0 rounded-full transition-transform active:scale-95"
            >
              <span className="absolute -inset-1 rounded-full bg-gradient-to-br from-primary via-gold/70 to-primary/40 opacity-90 blur-[2px]" />
              <ChatAvatar
                path={myProfile?.avatarPath}
                name={myProfile?.fullName || myProfile?.email || "Cube"}
                className="relative h-11 w-11 border-2 border-photo-foreground/80"
                fallbackClassName="bg-photo text-photo-foreground text-sm font-semibold"
              />
            </button>
          </div>

          {/* Month selector */}
          <div className="photo-glass mt-5 flex items-center justify-between rounded-full p-1" data-testid="month-selector">
            <button onClick={() => shiftMonth(-1)} aria-label={t("Предыдущий месяц", "Previous month")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-photo-foreground/10">
              <ChevronLeft size={18} />
            </button>
            <div className="text-center">
              <p className="text-sm font-semibold first-letter:uppercase" data-testid="month-label">
                {new Date(selectedYear, selectedMonth).toLocaleDateString(locale, { month: "long", year: "numeric" })}
              </p>
              {!isCurrentMonth && (
                <button
                  onClick={() => { const now = new Date(); setSelectedMonth(now.getMonth()); setSelectedYear(now.getFullYear()); }}
                  className="text-[10px] font-semibold text-gold"
                >
                  {t("← Текущий месяц", "← Current month")}
                </button>
              )}
            </div>
            <button onClick={() => { if (!isCurrentMonth) shiftMonth(1); }} disabled={isCurrentMonth} aria-label={t("Следующий месяц", "Next month")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-photo-foreground/10 disabled:opacity-30">
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Balance and financial health */}
          <div className="mt-5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.18em] text-photo-foreground/65">{t("Остаток за месяц", "Left this month")}</p>
              <motion.p key={`${selectedYear}-${selectedMonth}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-1 truncate text-4xl font-extrabold tabular-nums leading-none" data-testid="home-balance">
                {currency}{fmt(savings)}
              </motion.p>
              <p className="mt-2 text-xs text-photo-foreground/70">
                {t("Среднее в день", "Daily average")}: <span className="font-semibold text-photo-foreground">{currency}{fmt(dailyAverage)}</span>
                {monthlyIncome > 0 && <> · {savingsPercentage.toFixed(0)}% {t("от дохода", "of income")}</>}
              </p>
            </div>
            <div className="relative h-[84px] w-[84px] shrink-0" data-testid="health-score" aria-label={`${t("Индекс финансового здоровья", "Financial Health Score")}: ${healthScore}`}>
              <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
                <circle cx="40" cy="40" r="34" fill="none" stroke="hsl(var(--photo-foreground) / 0.18)" strokeWidth="6" />
                <motion.circle cx="40" cy="40" r="34" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" className={scoreColor}
                  strokeDasharray={ring} initial={{ strokeDashoffset: ring }} animate={{ strokeDashoffset: ring * (1 - Math.max(0, Math.min(100, healthScore)) / 100) }} transition={{ duration: 1, ease: "easeOut" }} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-extrabold tabular-nums leading-none">{healthScore}</span>
                <span className="mt-0.5 text-[8px] uppercase tracking-wider text-photo-foreground/65">{t("здоровье", "health")}</span>
              </div>
            </div>
          </div>

          {/* Key numbers: tap to open the records behind them */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            {tiles.map((tile, index) => (
              <motion.button
                key={tile.id} type="button" onClick={tile.onClick} data-testid={`home-${tile.id}`}
                initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * index }} whileTap={{ scale: 0.96 }}
                className="photo-glass min-w-0 rounded-2xl px-2.5 py-3 text-left"
              >
                <tile.icon size={15} className={tile.tone} />
                <p className="mt-1.5 truncate text-base font-bold tabular-nums leading-none">{currency}{fmt(tile.value)}</p>
                <p className="mt-1 text-[10px] text-photo-foreground/70">{tile.label}</p>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-6 px-5 pt-6">

      {/* Add Operation */}
      <AddOperationDialog />

      {/* Debts, goals, social debts and the archive */}
      <FinanceSections />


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
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={{
                  backgroundColor: "hsl(var(--popover))",
                  color: "hsl(var(--popover-foreground))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "12px",
                  fontSize: "11px",
                }} />
                <Line type="monotone" dataKey="balance" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3, fill: "hsl(var(--primary))" }} />
                <Line type="monotone" dataKey="income" stroke="hsl(var(--income))" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
                <Line type="monotone" dataKey="expenses" stroke="hsl(var(--expense))" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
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
    </div>
  );
};

export default Dashboard;
