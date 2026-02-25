import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, CreditCard, X, CalendarDays } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";

const DebtManager = () => {
  const { debts, totalDebt, addDebt, removeDebt, payDebt, currency, t, allocation } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");

  const handleAdd = () => {
    if (!title.trim() || !amount || Number(amount) <= 0 || !dueDate) return;
    addDebt(title.trim(), Number(amount), dueDate);
    setTitle("");
    setAmount("");
    setDueDate("");
    setShowAdd(false);
  };

  const formatDate = (iso: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
  };

  const getMonthsLeft = (dueDate: string) => {
    const now = new Date();
    const due = new Date(dueDate);
    return Math.max(1, (due.getFullYear() - now.getFullYear()) * 12 + due.getMonth() - now.getMonth());
  };

  return (
    <div className="space-y-3">
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
        className="card-glass-highlight p-6 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <CreditCard size={18} className="text-expense" />
          <p className="text-sm text-muted-foreground font-medium">{t("Задолженности", "Total Debt")}</p>
        </div>
        <p className="text-4xl font-extrabold text-expense tracking-tight">
          {currency}{totalDebt.toLocaleString()}
        </p>
      </motion.div>

      {totalDebt > 0 && allocation.recommendedDebtPayment > 0 && (
        <div className="card-glass p-4">
          <p className="text-xs text-muted-foreground mb-2">
            {t(
              `Внесли рекомендуемую сумму ${currency}${allocation.recommendedDebtPayment.toFixed(0)} на долги?`,
              `Did you pay the recommended ${currency}${allocation.recommendedDebtPayment.toFixed(0)} towards debts?`
            )}
          </p>
          <div className="flex gap-2">
            <button onClick={() => {
              if (debts.length > 0) {
                const unpaid = debts.find(d => d.paidAmount < d.totalAmount);
                if (unpaid) payDebt(unpaid.id, allocation.recommendedDebtPayment);
              }
            }}
              className="flex-1 py-2 rounded-xl text-xs font-semibold bg-income/10 text-income">
              {t("Да", "Yes")}
            </button>
            <button className="flex-1 py-2 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground">
              {t("Нет", "No")}
            </button>
          </div>
        </div>
      )}

      {debts.map((debt) => {
        const remaining = debt.totalAmount - debt.paidAmount;
        const progress = debt.totalAmount > 0 ? (debt.paidAmount / debt.totalAmount) * 100 : 0;
        const monthsLeft = debt.dueDate ? getMonthsLeft(debt.dueDate) : null;
        const monthlyPayment = monthsLeft && remaining > 0 ? remaining / monthsLeft : 0;
        return (
          <motion.div key={debt.id} layout className="card-glass p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-foreground">{debt.title}</p>
              <button onClick={() => removeDebt(debt.id)} className="text-muted-foreground hover:text-expense">
                <Trash2 size={14} />
              </button>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>{t("Осталось", "Remaining")}: {currency}{remaining.toLocaleString()}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            {debt.dueDate && (
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span className="flex items-center gap-1"><CalendarDays size={10} /> {t("Срок", "Due")}: {formatDate(debt.dueDate)}</span>
                <span>{currency}{monthlyPayment.toFixed(0)}/{t("мес", "mo")}</span>
              </div>
            )}
            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </motion.div>
        );
      })}

      <AnimatePresence>
        {showAdd ? (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="card-glass p-4 space-y-3">
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-foreground">{t("Новый долг", "New Debt")}</p>
              <button onClick={() => setShowAdd(false)} className="text-muted-foreground"><X size={16} /></button>
            </div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("Название", "Title")}
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
            <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t("Сумма", "Amount")} type="number"
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
            <div>
              <label className="text-[10px] text-muted-foreground mb-1 block">{t("Срок погашения", "Due date")}</label>
              <input value={dueDate} onChange={(e) => setDueDate(e.target.value)} type="date"
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <button onClick={handleAdd} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">
              {t("Добавить", "Add")}
            </button>
          </motion.div>
        ) : (
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)}
            className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs">
            <Plus size={16} />
            {t("Добавить долг", "Add Debt")}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DebtManager;
