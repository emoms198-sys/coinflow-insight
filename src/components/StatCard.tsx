import { motion } from "framer-motion";
import { TrendingUp, TrendingDown } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string;
  change?: number;
  variant?: "default" | "income" | "expense";
}

const StatCard = ({ label, value, change, variant = "default" }: StatCardProps) => {
  const isPositive = change !== undefined && change >= 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="card-glass p-4 flex-1 min-w-0"
    >
      <p className="text-xs text-muted-foreground font-medium mb-1 truncate">{label}</p>
      <p className={`text-lg font-bold tracking-tight ${
        variant === "income" ? "text-income" : variant === "expense" ? "text-expense" : "text-foreground"
      }`}>
        {value}
      </p>
      {change !== undefined && (
        <div className={`flex items-center gap-1 mt-1 ${isPositive ? "text-income" : "text-expense"}`}>
          {isPositive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          <span className="text-[10px] font-semibold">{Math.abs(change).toFixed(1)}%</span>
        </div>
      )}
    </motion.div>
  );
};

export default StatCard;
