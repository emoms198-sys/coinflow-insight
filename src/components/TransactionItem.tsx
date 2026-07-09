import { motion } from "framer-motion";
import type { Transaction } from "@/contexts/FinanceContext";
import { useFinance, CATEGORY_EMOJIS } from "@/contexts/FinanceContext";

interface TransactionItemProps {
  transaction: Transaction;
  index: number;
}

const TransactionItem = ({ transaction, index }: TransactionItemProps) => {
  const isIncome = transaction.type === "income";
  const { currency, fmt } = useFinance();
  const txCurrency = transaction.currency || currency;
  const emoji = CATEGORY_EMOJIS[transaction.category] || "📦";

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex items-center gap-3 py-3 px-1"
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-lg ${
        isIncome ? "bg-income/10" : "bg-expense/10"
      }`}>
        {emoji}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{transaction.title}</p>
        <p className="text-[11px] text-muted-foreground">
          {new Date(transaction.date).toLocaleDateString("ru-RU", { month: "short", day: "numeric" })}
          {transaction.time && ` · ${transaction.time}`}
        </p>
      </div>
      <p className={`text-sm font-semibold tabular-nums ${isIncome ? "text-income" : "text-expense"}`}>
        {isIncome ? "+" : "-"}{txCurrency}{fmt(transaction.amount)}
      </p>
    </motion.div>
  );
};

export default TransactionItem;
