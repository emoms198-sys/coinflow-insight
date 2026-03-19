import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, X, Repeat, ChevronDown } from "lucide-react";
import { useFinance, TransactionCategory, CATEGORY_EMOJIS } from "@/contexts/FinanceContext";

const MonthlyExpenses = () => {
  const { recurringExpenses, totalRecurring, addRecurringExpense, removeRecurringExpense, categoryLabels, currency, t, fmt } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("bills");

  const categories: TransactionCategory[] = ["bills", "food", "transport", "health", "education", "entertainment", "shopping", "other"];

  const handleAdd = () => {
    if (!title.trim() || !amount || Number(amount) <= 0) return;
    addRecurringExpense(title.trim(), Number(amount), category);
    setTitle("");
    setAmount("");
    setShowAdd(false);
  };

  return (
    <div className="space-y-3">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between"
      >
        <div className="flex items-center gap-2">
          <Repeat size={14} className="text-warning" />
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t("Ежемесячные расходы", "Monthly Expenses")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-sm font-bold text-foreground">{currency}{fmt(totalRecurring)}</p>
          <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
            <ChevronDown size={16} className="text-muted-foreground" />
          </motion.div>
        </div>
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-3 overflow-hidden"
          >
            {recurringExpenses.map((exp) => (
              <motion.div key={exp.id} layout className="card-glass p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-base">{CATEGORY_EMOJIS[exp.category]}</span>
                  <div>
                    <p className="text-sm font-semibold text-foreground">{exp.title}</p>
                    <p className="text-[10px] text-muted-foreground">{categoryLabels[exp.category]}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <p className="text-sm font-bold text-expense">{currency}{fmt(exp.amount)}</p>
                  <button onClick={() => removeRecurringExpense(exp.id)} className="text-muted-foreground hover:text-expense">
                    <Trash2 size={14} />
                  </button>
                </div>
              </motion.div>
            ))}

            <AnimatePresence>
              {showAdd ? (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                  className="card-glass p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <p className="text-sm font-semibold text-foreground">{t("Новый расход", "New Expense")}</p>
                    <button onClick={() => setShowAdd(false)} className="text-muted-foreground"><X size={16} /></button>
                  </div>
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("Название", "Title")}
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                  <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t("Сумма", "Amount")} type="number"
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                  <div className="flex flex-wrap gap-1.5">
                    {categories.map((c) => (
                      <button key={c} onClick={() => setCategory(c)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors flex items-center gap-1 ${
                          category === c ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                        }`}>
                        <span>{CATEGORY_EMOJIS[c]}</span>
                        {categoryLabels[c]}
                      </button>
                    ))}
                  </div>
                  <button onClick={handleAdd} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">
                    {t("Добавить", "Add")}
                  </button>
                </motion.div>
              ) : (
                <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)}
                  className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs">
                  <Plus size={16} />
                  {t("Добавить расход", "Add Expense")}
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default MonthlyExpenses;
