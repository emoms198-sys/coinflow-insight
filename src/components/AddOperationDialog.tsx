import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, X } from "lucide-react";
import { useFinance, TransactionCategory, CATEGORY_EMOJIS } from "@/contexts/FinanceContext";

const AddOperationDialog = () => {
  const { addTransaction, categoryLabels, currency, setCurrency, t } = useFinance();
  const currencies: Array<"$" | "₽" | "€" | "£" | "¥" | "SM"> = ["$", "₽", "€", "£", "¥", "SM"];
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"income" | "expense">("expense");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<TransactionCategory>("food");
  const [date, setDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [time, setTime] = useState(() => {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
  });

  const expenseCategories: TransactionCategory[] = ["food", "transport", "entertainment", "shopping", "bills", "health", "education", "other"];
  const incomeCategories: TransactionCategory[] = ["salary", "freelance", "other"];
  const categories = type === "income" ? incomeCategories : expenseCategories;

  const handleAdd = () => {
    if (!title.trim() || !amount || isNaN(Number(amount)) || Number(amount) <= 0) return;
    addTransaction({ title: title.trim(), amount: Number(amount), type, category, date, time, currency });
    setTitle(""); setAmount(""); setDate(new Date().toISOString().split("T")[0]); setOpen(false);
  };

  return (
    <>
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => setOpen(true)}
        className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs"
      >
        <Plus size={16} />
        {t("Дневной доход/расход", "Daily Income/Expense")}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="w-[90%] max-w-md bg-card border border-border rounded-3xl p-5 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground">{t("Новая операция", "New Operation")}</h3>
                <button onClick={() => setOpen(false)} className="text-muted-foreground"><X size={20} /></button>
              </div>

              <div className="flex gap-2">
                {(["income", "expense"] as const).map((tp) => (
                  <button key={tp}
                    onClick={() => { setType(tp); setCategory(tp === "income" ? "salary" : "food"); }}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-colors ${
                      type === tp
                        ? tp === "income" ? "bg-income/10 text-income" : "bg-expense/10 text-expense"
                        : "bg-secondary text-muted-foreground"
                    }`}>
                    {tp === "income" ? t("Доход", "Income") : t("Расход", "Expense")}
                  </button>
                ))}
              </div>

              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("Название", "Title")}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />

              <div className="flex gap-2 items-stretch">
                <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={t("Сумма", "Amount")} type="number"
                  className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                <div className="relative">
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as typeof currency)}
                    className="h-full bg-secondary text-foreground text-sm font-semibold rounded-xl px-3 pr-7 outline-none focus:ring-1 focus:ring-primary appearance-none cursor-pointer"
                    aria-label={t("Валюта", "Currency")}
                  >
                    {currencies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground text-[10px]">▼</span>
                </div>
              </div>


              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[10px] text-muted-foreground mb-1 block">{t("Дата", "Date")}</label>
                  <input value={date} onChange={(e) => setDate(e.target.value)} type="date"
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary" />
                </div>
                <div className="flex-1">
                  <label className="text-[10px] text-muted-foreground mb-1 block">{t("Время", "Time")}</label>
                  <input value={time} onChange={(e) => setTime(e.target.value)} type="time"
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary" />
                </div>
              </div>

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

              <div className="flex gap-2 pt-2">
                <button onClick={() => setOpen(false)} className="flex-1 py-3 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground">
                  {t("Отмена", "Cancel")}
                </button>
                <button onClick={handleAdd} className="flex-1 py-3 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">
                  {t("Добавить", "Add")}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default AddOperationDialog;
