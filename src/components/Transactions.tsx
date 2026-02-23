import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useFinance } from "@/contexts/FinanceContext";
import TransactionItem from "./TransactionItem";

type FilterType = "all" | "income" | "expense";

const Transactions = () => {
  const { transactions, t } = useFinance();
  const [filter, setFilter] = useState<FilterType>("all");

  const filtered = useMemo(
    () => (filter === "all" ? transactions : transactions.filter((tx) => tx.type === filter)),
    [transactions, filter]
  );

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [filtered]
  );

  const filters: { id: FilterType; label: string }[] = [
    { id: "all", label: t("Все", "All") },
    { id: "income", label: t("Доходы", "Income") },
    { id: "expense", label: t("Расходы", "Expenses") },
  ];

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">{t("Транзакции", "Transactions")}</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{sorted.length} {t("транзакций за месяц", "transactions this month")}</p>
      </div>

      <div className="flex gap-2">
        {filters.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)}
            className={`relative px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              filter === f.id ? "text-primary-foreground" : "text-muted-foreground bg-secondary"
            }`}>
            {filter === f.id && (
              <motion.div layoutId="filter-pill" className="absolute inset-0 bg-primary rounded-full"
                transition={{ type: "spring", stiffness: 400, damping: 30 }} />
            )}
            <span className="relative z-10">{f.label}</span>
          </button>
        ))}
      </div>

      <div className="card-glass p-3 divide-y divide-border">
        {sorted.map((tx, i) => <TransactionItem key={tx.id} transaction={tx} index={i} />)}
      </div>
    </div>
  );
};

export default Transactions;
