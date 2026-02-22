import { motion } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { useFinance } from "@/contexts/FinanceContext";
import { Activity } from "lucide-react";

const Analytics = () => {
  const { expensesByCategory, monthlyBalanceData, healthScore } = useFinance();

  const scoreColor = healthScore >= 70 ? "text-income" : healthScore >= 40 ? "text-warning" : "text-expense";
  const scoreLabel = healthScore >= 70 ? "Отлично" : healthScore >= 40 ? "Нормально" : "Требует внимания";

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold text-foreground">Аналитика</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Обзор финансового здоровья</p>
      </div>

      {/* Health Score */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="card-glass-highlight p-6 text-center"
      >
        <Activity size={20} className="text-primary mx-auto mb-2" />
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-2">Индекс финансового здоровья</p>
        <p className={`text-5xl font-extrabold ${scoreColor}`}>{healthScore}</p>
        <p className={`text-sm font-medium mt-1 ${scoreColor}`}>{scoreLabel}</p>
      </motion.div>

      {/* Expenses by Category */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="card-glass p-5"
      >
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-4">Расходы по категориям</p>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={expensesByCategory}
                cx="50%"
                cy="50%"
                innerRadius={50}
                outerRadius={80}
                paddingAngle={3}
                dataKey="value"
                stroke="none"
              >
                {expensesByCategory.map((entry, i) => (
                  <Cell key={i} fill={entry.fill} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3">
          {expensesByCategory.map((entry) => (
            <div key={entry.name} className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.fill }} />
              <span className="text-[10px] text-muted-foreground">{entry.name}</span>
              <span className="text-[10px] font-semibold text-foreground">${entry.value}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Monthly Balance Chart */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="card-glass p-5"
      >
        <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-4">Тренд баланса</p>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={monthlyBalanceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 12%, 18%)" />
              <XAxis dataKey="month" tick={{ fontSize: 10, fill: "hsl(220, 10%, 55%)" }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: "hsl(220, 10%, 55%)" }} axisLine={false} tickLine={false} width={40} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "hsl(220, 15%, 10%)",
                  border: "1px solid hsl(220, 12%, 18%)",
                  borderRadius: "12px",
                  fontSize: "11px",
                }}
              />
              <Line type="monotone" dataKey="balance" stroke="hsl(160, 84%, 39%)" strokeWidth={2} dot={{ r: 3, fill: "hsl(160, 84%, 39%)" }} />
              <Line type="monotone" dataKey="income" stroke="hsl(200, 80%, 50%)" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
              <Line type="monotone" dataKey="expenses" stroke="hsl(0, 72%, 51%)" strokeWidth={1.5} dot={false} strokeDasharray="4 4" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>
    </div>
  );
};

export default Analytics;
