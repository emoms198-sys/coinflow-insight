import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useFinance } from "@/contexts/FinanceContext";
import TransactionItem from "./TransactionItem";

type FilterType = "all" | "income" | "expense";

const Transactions = () => {
  const { transactions } = useFinance();
  const [filter, setFilter] = useState<FilterType>("all");

  const filtered = useMemo(
    () => (filter === "all" ? transactions : transactions.filter((t) => t.type === filter)),
    [transactions, filter]
  );

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [filtered]
  );

  const filters: { id: FilterType; label: string }[] = [
    { id: "all", label: "All" },
    { id: "income", label: "Income" },
    { id: "expense", label: "Expenses" },
  ];

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">Transactions</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{sorted.length} transactions this month</p>
      </div>

      {/* Filters */}
      <div className="flex gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className={`relative px-4 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              filter === f.id ? "text-primary-foreground" : "text-muted-foreground bg-secondary"
            }`}
          >
            {filter === f.id && (
              <motion.div
                layoutId="filter-pill"
                className="absolute inset-0 bg-primary rounded-full"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <span className="relative z-10">{f.label}</span>
          </button>
        ))}
      </div>

      {/* List */}
      <div className="card-glass p-3 divide-y divide-border">
        {sorted.map((tx, i) => (
          <TransactionItem key={tx.id} transaction={tx} index={i} />
        ))}
      </div>
    </div>
  );
};

export default Transactions;
