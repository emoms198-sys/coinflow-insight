import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, Save } from "lucide-react";
import { useFinance, CATEGORY_EMOJIS, Transaction } from "@/contexts/FinanceContext";

interface TransactionEditorProps {
  type: "income" | "expense";
  onClose: () => void;
}

const TransactionEditor = ({ type, onClose }: TransactionEditorProps) => {
  const { transactions, updateTransaction, removeTransaction, currency, categoryLabels, t } = useFinance();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editTime, setEditTime] = useState("");

  const filtered = transactions
    .filter((tx) => tx.type === type)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const startEdit = (tx: Transaction) => {
    setEditingId(tx.id);
    setEditAmount(tx.amount.toString());
    setEditDate(tx.date);
    setEditTime(tx.time || "");
  };

  const saveEdit = (id: string) => {
    if (!editAmount || Number(editAmount) <= 0) return;
    updateTransaction(id, {
      amount: Number(editAmount),
      date: editDate,
      time: editTime,
    });
    setEditingId(null);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <motion.div
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="w-full max-w-md bg-card border-t border-border rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-foreground">
            {type === "income" ? t("Все доходы", "All Income") : t("Все расходы", "All Expenses")}
          </h3>
          <button onClick={onClose} className="text-muted-foreground"><X size={20} /></button>
        </div>

        {filtered.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-8">
            {t("Нет записей", "No entries")}
          </p>
        )}

        <div className="space-y-2">
          {filtered.map((tx) => {
            const emoji = CATEGORY_EMOJIS[tx.category] || "📦";
            const isEditing = editingId === tx.id;

            return (
              <motion.div key={tx.id} layout className="card-glass p-3">
                {isEditing ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-foreground">{emoji} {tx.title}</p>
                    <div className="flex gap-2">
                      <input value={editAmount} onChange={(e) => setEditAmount(e.target.value)} type="number"
                        className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
                        placeholder={t("Сумма", "Amount")} />
                    </div>
                    <div className="flex gap-2">
                      <input value={editDate} onChange={(e) => setEditDate(e.target.value)} type="date"
                        className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary" />
                      <input value={editTime} onChange={(e) => setEditTime(e.target.value)} type="time"
                        className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary" />
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setEditingId(null)}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground">
                        {t("Отмена", "Cancel")}
                      </button>
                      <button onClick={() => saveEdit(tx.id)}
                        className="flex-1 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-1">
                        <Save size={12} /> {t("Сохранить", "Save")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-3" onClick={() => startEdit(tx)}>
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-base ${
                      type === "income" ? "bg-income/10" : "bg-expense/10"
                    }`}>
                      {emoji}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{tx.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(tx.date).toLocaleDateString("ru-RU", { month: "short", day: "numeric" })}
                        {tx.time && ` · ${tx.time}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className={`text-sm font-semibold tabular-nums ${type === "income" ? "text-income" : "text-expense"}`}>
                        {currency}{tx.amount.toLocaleString()}
                      </p>
                      <button onClick={(e) => { e.stopPropagation(); removeTransaction(tx.id); }}
                        className="text-muted-foreground hover:text-expense">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
};

export default TransactionEditor;
