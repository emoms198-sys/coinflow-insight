import { motion } from "framer-motion";
import { ArrowUpRight, ArrowDownRight, Target, TrendingUp, CalendarDays, DollarSign } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";

const SmartCalculator = () => {
  const {
    monthlyIncome, monthlyExpenses, savings, savingsPercentage,
    dailyAverage, remainingBudget, projectedSavings3m, currency, t,
  } = useFinance();

  const stats = [
    { label: t("Доход за месяц", "Monthly Income"), value: `${currency}${monthlyIncome.toLocaleString()}`, icon: ArrowUpRight, variant: "income" as const },
    { label: t("Расходы за месяц", "Monthly Expenses"), value: `${currency}${monthlyExpenses.toLocaleString()}`, icon: ArrowDownRight, variant: "expense" as const },
    { label: t("Накопления", "Savings"), value: `${currency}${savings.toLocaleString()}`, icon: Target, variant: "default" as const },
    { label: t("Процент накоплений", "Savings %"), value: `${savingsPercentage.toFixed(1)}%`, icon: TrendingUp, variant: "default" as const },
    { label: t("Среднее в день", "Daily Average"), value: `${currency}${dailyAverage.toFixed(0)}`, icon: CalendarDays, variant: "expense" as const },
    { label: t("Остаток бюджета", "Remaining Budget"), value: `${currency}${Math.max(0, remainingBudget).toFixed(0)}`, icon: DollarSign, variant: (remainingBudget >= 0 ? "income" : "expense") as "income" | "expense" },
  ];

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">{t("Умный калькулятор", "Smart Calculator")}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{t("Финансовая аналитика", "Financial Analytics")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {stats.map((s, i) => (
          <motion.div key={s.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }} className="card-glass p-4">
            <div className="flex items-center gap-2 mb-2">
              <s.icon size={14} className={
                s.variant === "income" ? "text-income" : s.variant === "expense" ? "text-expense" : "text-primary"
              } />
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{s.label}</p>
            </div>
            <p className={`text-lg font-bold ${
              s.variant === "income" ? "text-income" : s.variant === "expense" ? "text-expense" : "text-foreground"
            }`}>{s.value}</p>
          </motion.div>
        ))}
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
        className="card-glass-highlight p-4">
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">
          {t("Прогноз на 3 месяца", "3-Month Projection")}
        </p>
        <p className={`text-2xl font-bold ${projectedSavings3m >= 0 ? "text-income" : "text-expense"}`}>
          {projectedSavings3m >= 0 ? "+" : ""}{currency}{projectedSavings3m.toLocaleString()}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1">
          {projectedSavings3m >= 0 ? t("Вы на верном пути", "You're on track") : t("Расходы превышают доходы", "Expenses exceed income")}
        </p>
      </motion.div>
    </div>
  );
};

export default SmartCalculator;
