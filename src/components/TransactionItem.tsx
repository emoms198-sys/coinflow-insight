import { motion } from "framer-motion";
import {
  Briefcase, Laptop, UtensilsCrossed, Car, Gamepad2,
  ShoppingBag, Receipt, Heart, GraduationCap, MoreHorizontal,
} from "lucide-react";
import type { Transaction, TransactionCategory } from "@/contexts/FinanceContext";
import { useFinance } from "@/contexts/FinanceContext";

const iconMap: Record<TransactionCategory, React.ElementType> = {
  salary: Briefcase,
  freelance: Laptop,
  food: UtensilsCrossed,
  transport: Car,
  entertainment: Gamepad2,
  shopping: ShoppingBag,
  bills: Receipt,
  health: Heart,
  education: GraduationCap,
  other: MoreHorizontal,
};

interface TransactionItemProps {
  transaction: Transaction;
  index: number;
}

const TransactionItem = ({ transaction, index }: TransactionItemProps) => {
  const Icon = iconMap[transaction.category] || MoreHorizontal;
  const isIncome = transaction.type === "income";
  const { currency } = useFinance();

  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex items-center gap-3 py-3 px-1"
    >
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
        isIncome ? "bg-income/10" : "bg-expense/10"
      }`}>
        <Icon size={18} className={isIncome ? "text-income" : "text-expense"} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground truncate">{transaction.title}</p>
        <p className="text-[11px] text-muted-foreground">{new Date(transaction.date).toLocaleDateString("ru-RU", { month: "short", day: "numeric" })}</p>
      </div>
      <p className={`text-sm font-semibold tabular-nums ${isIncome ? "text-income" : "text-expense"}`}>
        {isIncome ? "+" : "-"}{currency}{transaction.amount.toLocaleString()}
      </p>
    </motion.div>
  );
};

export default TransactionItem;
