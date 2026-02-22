import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, ArrowUpRight, ArrowDownRight, Target, TrendingUp, CalendarDays, DollarSign } from "lucide-react";
import { useFinance, TransactionCategory } from "@/contexts/FinanceContext";

const SmartCalculator = () => {
  const {
    monthlyIncome, monthlyExpenses, savings, savingsPercentage,
    dailyAverage, remainingBudget, projectedSavings3m,
    addTransaction, categoryLabels,
  } = useFinance();

  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("food");

  const handleAdd = () => {
    if (!title || !amount || isNaN(Number(amount))) return;
    addTransaction({
      title,
      amount: Number(amount),
      type,
      category,
      date: new Date().toISOString().split("T")[0],
    });
    setTitle("");
    setAmount("");
    setShowForm(false);
  };

  const stats = [
    { label: "Доход за месяц", value: `$${monthlyIncome.toLocaleString()}`, icon: ArrowUpRight, variant: "income" as const },
    { label: "Расходы за месяц", value: `$${monthlyExpenses.toLocaleString()}`, icon: ArrowDownRight, variant: "expense" as const },
    { label: "Накопления", value: `$${savings.toLocaleString()}`, icon: Target, variant: "default" as const },
    { label: "Процент накоплений", value: `${savingsPercentage.toFixed(1)}%`, icon: TrendingUp, variant: "default" as const },
    { label: "Среднее в день", value: `$${dailyAverage.toFixed(0)}`, icon: CalendarDays, variant: "expense" as const },
    { label: "Остаток бюджета", value: `$${Math.max(0, remainingBudget).toFixed(0)}`, icon: DollarSign, variant: remainingBudget >= 0 ? "income" as const : "expense" as const },
  ];

  const expenseCategories: TransactionCategory[] = ["food", "transport", "entertainment", "shopping", "bills", "health", "education", "other"];
  const incomeCategories: TransactionCategory[] = ["salary", "freelance", "other"];
  const categories = type === "income" ? incomeCategories : expenseCategories;

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">Умный калькулятор</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Финансовая аналитика в реальном времени</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="card-glass p-4"
          >
            <div className="flex items-center gap-2 mb-2">
              <s.icon size={14} className={
                s.variant === "income" ? "text-income" : s.variant === "expense" ? "text-expense" : "text-primary"
              } />
              <p className="text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{s.label}</p>
            </div>
            <p className={`text-lg font-bold ${
              s.variant === "income" ? "text-income" : s.variant === "expense" ? "text-expense" : "text-foreground"
            }`}>
              {s.value}
            </p>
          </motion.div>
        ))}
      </div>

      {/* Projection */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.3 }}
        className="card-glass-highlight p-4"
      >
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-1">Прогноз на 3 месяца</p>
        <p className={`text-2xl font-bold ${projectedSavings3m >= 0 ? "text-income" : "text-expense"}`}>
          {projectedSavings3m >= 0 ? "+" : ""}${projectedSavings3m.toLocaleString()}
        </p>
        <p className="text-[11px] text-muted-foreground mt-1">
          {projectedSavings3m >= 0 ? "Вы на верном пути" : "Расходы превышают доходы"}
        </p>
      </motion.div>

      {/* Add Transaction */}
      {!showForm ? (
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => setShowForm(true)}
          className="w-full card-glass p-4 flex items-center justify-center gap-2 text-primary font-semibold text-sm"
        >
          <Plus size={18} />
          Добавить транзакцию
        </motion.button>
      ) : (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="card-glass p-4 space-y-3"
        >
          {/* Type Toggle */}
          <div className="flex gap-2">
            {(["income", "expense"] as const).map((t) => (
              <button
                key={t}
                onClick={() => { setType(t); setCategory(t === "income" ? "salary" : "food"); }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  type === t
                    ? t === "income" ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
                    : "bg-secondary text-muted-foreground"
                }`}
              >
                {t === "income" ? "Доход" : "Расход"}
              </button>
            ))}
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Название"
            className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
          />
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Сумма"
            type="number"
            className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
          />

          {/* Category Select */}
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                  category === c ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                }`}
              >
                {categoryLabels[c]}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowForm(false)}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground"
            >
              Отмена
            </button>
            <button
              onClick={handleAdd}
              className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground"
            >
              Добавить
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default SmartCalculator;
