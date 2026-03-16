import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, CreditCard, X, CalendarDays, Star, Coins } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";

const DebtManager = () => {
  const { debts, totalDebt, addDebt, removeDebt, payDebt, goals, totalGoalTarget, addGoal, removeGoal, addToGoal, currency, t, fmt, allocation } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [goalDueDate, setGoalDueDate] = useState("");
  const [customGoalAmount, setCustomGoalAmount] = useState<Record<string, string>>({});
  const [showGoalInput, setShowGoalInput] = useState<string | null>(null);
  const [customDebtAmount, setCustomDebtAmount] = useState<Record<string, string>>({});
  const [showDebtInput, setShowDebtInput] = useState<string | null>(null);

  const handleAdd = () => {
    if (!title.trim() || !amount || Number(amount) <= 0 || !dueDate) return;
    addDebt(title.trim(), Number(amount), dueDate);
    setTitle(""); setAmount(""); setDueDate(""); setShowAdd(false);
  };

  const handleAddGoal = () => {
    if (!goalTitle.trim() || !goalAmount || Number(goalAmount) <= 0) return;
    addGoal(goalTitle.trim(), Number(goalAmount), goalDueDate || undefined);
    setGoalTitle(""); setGoalAmount(""); setGoalDueDate(""); setShowAddGoal(false);
  };

  const formatDate = (iso: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric" });
  };

  const getDaysLeft = (dueDate: string) => {
    const now = new Date();
    const due = new Date(dueDate);
    return Math.max(1, Math.ceil((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
  };

  const hasDebts = totalDebt > 0;
  const hasGoals = goals.length > 0;

  return (
    <div className="space-y-3">
      {/* Hero card */}
      <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
        className="card-glass-highlight p-6 text-center">
        {hasDebts ? (
          <>
            <div className="flex items-center justify-center gap-2 mb-2">
              <CreditCard size={18} className="text-expense" />
              <p className="text-sm text-muted-foreground font-medium">{t("Задолженности", "Total Debt")}</p>
            </div>
            <p className="text-4xl font-extrabold text-expense tracking-tight">{currency}{fmt(totalDebt)}</p>
            {hasGoals && (
              <div className="mt-3 pt-3 border-t border-border">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Star size={14} className="text-warning" />
                  <p className="text-xs text-muted-foreground">{t("Цель", "Goal")}</p>
                </div>
                <p className="text-2xl font-bold text-warning">{currency}{fmt(totalGoalTarget)}</p>
              </div>
            )}
          </>
        ) : hasGoals ? (
          <>
            <div className="flex items-center justify-center gap-2 mb-2">
              <Star size={18} className="text-warning" />
              <p className="text-sm text-muted-foreground font-medium">{t("Цель", "Goal")}</p>
            </div>
            <p className="text-4xl font-extrabold text-warning tracking-tight">{currency}{fmt(totalGoalTarget)}</p>
          </>
        ) : (
          <>
            <div className="flex items-center justify-center gap-2 mb-2">
              <Coins size={18} className="text-income" />
              <p className="text-sm text-muted-foreground font-medium">{t("Нет долгов и целей", "No debts or goals")}</p>
            </div>
            <p className="text-lg font-semibold text-income">{t("Добавьте долг или цель", "Add a debt or goal")}</p>
          </>
        )}
      </motion.div>

      {/* Daily debt recommendation */}
      {totalDebt > 0 && allocation.dailyDebtPayment > 0 && (
        <div className="card-glass p-4 space-y-2">
          <p className="text-xs text-muted-foreground mb-1">
            {t(`Рекомендация: ${currency}${allocation.dailyDebtPayment.toFixed(0)} в день на долги`, `Recommended: ${currency}${allocation.dailyDebtPayment.toFixed(0)}/day for debts`)}
          </p>
          {debts.filter(d => d.paidAmount < d.totalAmount).map((debt) => {
            const isOpen = showDebtInput === debt.id;
            const recommended = allocation.dailyDebtPayment;
            return (
              <div key={debt.id} className="space-y-1.5">
                {isOpen ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={customDebtAmount[debt.id] ?? recommended.toFixed(0)}
                      onChange={(e) => setCustomDebtAmount(prev => ({ ...prev, [debt.id]: e.target.value }))}
                      className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
                      placeholder={`${currency}${recommended.toFixed(0)}`}
                    />
                    <button
                      onClick={() => {
                        const val = Number(customDebtAmount[debt.id] ?? recommended);
                        if (val > 0) {
                          payDebt(debt.id, val);
                          if (val < recommended) {
                            toast.info(t("Ты отложил меньше, но это лучше, чем ничего!", "You saved less, but it's better than nothing!"));
                          } else {
                            toast.success(t("Отлично! Платёж записан!", "Great! Payment recorded!"));
                          }
                        }
                        setShowDebtInput(null);
                        setCustomDebtAmount(prev => { const n = {...prev}; delete n[debt.id]; return n; });
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-income/10 text-income"
                    >
                      {t("Отложить", "Save")}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        payDebt(debt.id, recommended);
                        toast.success(t("Отлично! Платёж записан!", "Great! Payment recorded!"));
                      }}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold bg-income/10 text-income"
                    >
                      {t(`Отложил ${currency}${recommended.toFixed(0)}`, `Saved ${currency}${recommended.toFixed(0)}`)}
                    </button>
                    <button
                      onClick={() => {
                        setShowDebtInput(debt.id);
                        setCustomDebtAmount(prev => ({ ...prev, [debt.id]: "" }));
                      }}
                      className="py-2 px-3 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground"
                    >
                      {t("Другая сумма", "Other amount")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Debt list */}
      {debts.map((debt) => {
        const remaining = debt.totalAmount - debt.paidAmount;
        const progress = debt.totalAmount > 0 ? (debt.paidAmount / debt.totalAmount) * 100 : 0;
        const daysLeft = debt.dueDate ? getDaysLeft(debt.dueDate) : null;
        const dailyPayment = daysLeft && remaining > 0 ? remaining / daysLeft : 0;
        return (
          <motion.div key={debt.id} layout className="card-glass p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-foreground">{debt.title}</p>
              <button onClick={() => removeDebt(debt.id)} className="text-muted-foreground hover:text-expense"><Trash2 size={14} /></button>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>{t("Осталось", "Remaining")}: {currency}{fmt(remaining)}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            {debt.dueDate && (
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span className="flex items-center gap-1"><CalendarDays size={10} /> {t("Срок", "Due")}: {formatDate(debt.dueDate)}</span>
                <span>{currency}{dailyPayment.toFixed(0)}/{t("день", "day")}</span>
              </div>
            )}
            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </motion.div>
        );
      })}

      {/* Daily goal recommendation */}
      {goals.length > 0 && allocation.dailyGoalPayment > 0 && (
        <div className="card-glass p-4 space-y-2">
          <p className="text-xs text-muted-foreground mb-1">
            {t(`Рекомендация: ${currency}${Math.round(allocation.dailyGoalPayment)} в день на цели`, `Recommended: ${currency}${Math.round(allocation.dailyGoalPayment)}/day for goals`)}
          </p>
          {goals.filter(g => g.savedAmount < g.targetAmount).map((goal) => {
            const isOpen = showGoalInput === goal.id;
            const recommended = allocation.dailyGoalPayment;
            return (
              <div key={goal.id} className="space-y-1.5">
                {isOpen ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={customGoalAmount[goal.id] ?? Math.round(recommended).toString()}
                      onChange={(e) => setCustomGoalAmount(prev => ({ ...prev, [goal.id]: e.target.value }))}
                      className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
                      placeholder={`${currency}${Math.round(recommended)}`}
                    />
                    <button
                      onClick={() => {
                        const val = Number(customGoalAmount[goal.id] ?? recommended);
                        if (val > 0) {
                          addToGoal(goal.id, val);
                          if (val < recommended) {
                            toast.info(t("Ты отложил меньше, но это лучше, чем ничего!", "You saved less, but it's better than nothing!"));
                          } else {
                            toast.success(t("Отлично! Сумма добавлена к цели!", "Great! Amount added to goal!"));
                          }
                        }
                        setShowGoalInput(null);
                        setCustomGoalAmount(prev => { const n = {...prev}; delete n[goal.id]; return n; });
                      }}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-warning/10 text-warning"
                    >
                      {t("Отложить", "Save")}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        addToGoal(goal.id, recommended);
                        toast.success(t("Отлично! Сумма добавлена к цели!", "Great! Amount added to goal!"));
                      }}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold bg-warning/10 text-warning"
                    >
                      {t(`Отложил ${currency}${Math.round(recommended)}`, `Saved ${currency}${Math.round(recommended)}`)}
                    </button>
                    <button
                      onClick={() => {
                        setShowGoalInput(goal.id);
                        setCustomGoalAmount(prev => ({ ...prev, [goal.id]: "" }));
                      }}
                      className="py-2 px-3 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground"
                    >
                      {t("Другая сумма", "Other amount")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Goal list */}
      {goals.map((goal) => {
        const remaining = goal.targetAmount - goal.savedAmount;
        const progress = goal.targetAmount > 0 ? (goal.savedAmount / goal.targetAmount) * 100 : 0;
        const daysLeft = goal.dueDate ? getDaysLeft(goal.dueDate) : null;
        const dailySaving = daysLeft && remaining > 0 ? remaining / daysLeft : 0;
        return (
          <motion.div key={goal.id} layout className="card-glass p-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Star size={12} className="text-warning" /> {goal.title}</p>
              <button onClick={() => removeGoal(goal.id)} className="text-muted-foreground hover:text-expense"><Trash2 size={14} /></button>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mb-1">
              <span>{t("Осталось", "Remaining")}: {currency}{fmt(remaining)}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            {goal.dueDate && (
              <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                <span className="flex items-center gap-1"><CalendarDays size={10} /> {t("Срок", "Due")}: {formatDate(goal.dueDate)}</span>
                <span>{currency}{dailySaving.toFixed(0)}/{t("день", "day")}</span>
              </div>
            )}
            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-warning rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </motion.div>
        );
      })}

      {/* Add debt */}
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
            <button onClick={handleAdd} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">{t("Добавить", "Add")}</button>
          </motion.div>
        ) : (
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)}
            className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs">
            <Plus size={16} /> {t("Добавить долг", "Add Debt")}
          </motion.button>
        )}
      </AnimatePresence>

      {/* Add goal */}
      <AnimatePresence>
        {showAddGoal ? (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="card-glass p-4 space-y-3">
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-foreground">{t("Новая цель", "New Goal")}</p>
              <button onClick={() => setShowAddGoal(false)} className="text-muted-foreground"><X size={16} /></button>
            </div>
            <input value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder={t("Название цели", "Goal name")}
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
            <input value={goalAmount} onChange={(e) => setGoalAmount(e.target.value)} placeholder={t("Сумма", "Amount")} type="number"
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
            <div>
              <label className="text-[10px] text-muted-foreground mb-1 block">{t("Срок накопления", "Due date")}</label>
              <input value={goalDueDate} onChange={(e) => setGoalDueDate(e.target.value)} type="date"
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary" />
            </div>
            <button onClick={handleAddGoal} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-warning text-warning-foreground">{t("Добавить", "Add")}</button>
          </motion.div>
        ) : (
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAddGoal(true)}
            className="w-full card-glass p-3 flex items-center justify-center gap-2 text-warning font-semibold text-xs">
            <Star size={16} /> {t("Добавить цель", "Add Goal")}
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};

export default DebtManager;
