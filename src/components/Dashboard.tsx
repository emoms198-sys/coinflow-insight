import { motion } from "framer-motion";
import { Wallet, Lightbulb } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import StatCard from "./StatCard";

const Dashboard = () => {
  const { totalBalance, monthlyIncome, monthlyExpenses, savings, savingsPercentage, insights } = useFinance();

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-6">
      {/* Header */}
      <div>
        <p className="text-sm text-muted-foreground font-medium">Добрый вечер</p>
        <h1 className="text-xl font-bold text-foreground mt-0.5">Обзор финансов</h1>
      </div>

      {/* Total Balance Card */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="card-glass-highlight p-6 text-center"
      >
        <div className="flex items-center justify-center gap-2 mb-2">
          <Wallet size={18} className="text-primary" />
          <p className="text-sm text-muted-foreground font-medium">Общий баланс</p>
        </div>
        <p className="text-4xl font-extrabold text-foreground tracking-tight">
          ${totalBalance.toLocaleString()}
        </p>
        <p className="text-xs text-muted-foreground mt-2">Обновлено только что</p>
      </motion.div>

      {/* Stats Grid */}
      <div className="flex gap-3">
        <StatCard label="Доходы" value={`$${monthlyIncome.toLocaleString()}`} change={8.2} variant="income" />
        <StatCard label="Расходы" value={`$${monthlyExpenses.toLocaleString()}`} change={-3.1} variant="expense" />
        <StatCard label="Накопления" value={`$${savings.toLocaleString()}`} change={savingsPercentage} />
      </div>

      {/* Insights */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 mb-1">
          <Lightbulb size={14} className="text-warning" />
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Умные подсказки</p>
        </div>
        {insights.map((insight, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 + i * 0.1 }}
            className="card-glass p-3 text-xs text-secondary-foreground leading-relaxed"
          >
            {insight}
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default Dashboard;
