import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, CreditCard, X, CalendarDays, Star, Coins, Edit3, CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";
import SharedDebts from "./SharedDebts";
import { ShareResultButton } from "@/components/chat/ShareResultButton";

const DebtManager = () => {
  const { debts, totalDebt, addDebt, removeDebt, payDebt, updateDebt, goals, totalGoalTarget, addGoal, removeGoal, addToGoal, currency, t, fmt, allocation } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalAmount, setGoalAmount] = useState("");
  const [goalDueDate, setGoalDueDate] = useState("");
  const [customDebtId, setCustomDebtId] = useState<string | null>(null);
  const [customDebtAmount, setCustomDebtAmount] = useState("");
  const [customGoalId, setCustomGoalId] = useState<string | null>(null);
  const [customGoalAmount, setCustomGoalAmount] = useState("");
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [showPaidDebts, setShowPaidDebts] = useState(false);

  const activeDebts = debts.filter(d => d.paidAmount < d.totalAmount);
  const paidDebts = debts.filter(d => d.paidAmount >= d.totalAmount && d.totalAmount > 0);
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

  const startEditDebt = (debt: { id: string; title: string; totalAmount: number; dueDate: string }) => {
    setEditingDebtId(debt.id);
    setEditTitle(debt.title);
    setEditAmount(String(debt.totalAmount));
    setEditDueDate(debt.dueDate);
  };

  const saveEditDebt = () => {
    if (!editingDebtId || !editTitle.trim() || !editAmount || Number(editAmount) <= 0) return;
    updateDebt(editingDebtId, {
      title: editTitle.trim(),
      totalAmount: Number(editAmount),
      dueDate: editDueDate,
    });
    toast.success(t("Долг обновлён!", "Debt updated!"));
    setEditingDebtId(null);
  };

  const hasDebts = totalDebt > 0;
  const hasGoals = goals.length > 0;

  const handlePayDebt = (debtId: string, amount: number, isLessThanRecommended?: boolean) => {
    const debt = debts.find(d => d.id === debtId);
    if (!debt) return;
    const newPaid = Math.min(debt.totalAmount, debt.paidAmount + amount);
    const willBeFullyPaid = newPaid >= debt.totalAmount;
    
    payDebt(debtId, amount);
    
    if (willBeFullyPaid) {
      toast.success(t("🎉 Долг полностью погашен! Поздравляю!", "🎉 Debt fully paid! Congratulations!"));
    } else if (isLessThanRecommended) {
      toast.success(t("Ты отложил меньше, но это лучше, чем ничего!", "You saved less, but it's better than nothing!"));
    } else {
      toast.success(t("Отлично! Платёж записан!", "Great! Payment recorded!"));
    }
  };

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

      {/* Debt list with inline recommendations */}
      {activeDebts.map((debt) => {
        const remaining = debt.totalAmount - debt.paidAmount;
        const progress = debt.totalAmount > 0 ? (debt.paidAmount / debt.totalAmount) * 100 : 0;
        const daysLeft = debt.dueDate ? getDaysLeft(debt.dueDate) : null;
        const dailyPayment = daysLeft && remaining > 0 ? remaining / daysLeft : 0;
        const recommended = dailyPayment > 0 ? dailyPayment : allocation.dailyDebtPayment;
        const isActive = remaining > 0;

        return (
          <motion.div key={debt.id} layout className="card-glass p-3 space-y-2">
            <AnimatePresence mode="wait">
              {editingDebtId === debt.id ? (
                <motion.div key="edit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <p className="text-sm font-semibold text-foreground">{t("Редактировать", "Edit")}</p>
                    <button onClick={() => setEditingDebtId(null)} className="text-muted-foreground"><X size={16} /></button>
                  </div>
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} placeholder={t("Название", "Title")}
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                  <input value={editAmount} onChange={(e) => setEditAmount(e.target.value)} placeholder={t("Сумма", "Amount")} type="number"
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                  <input value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} type="date"
                    className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary" />
                  <button onClick={saveEditDebt} className="w-full py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">
                    {t("Сохранить", "Save")}
                  </button>
                </motion.div>
              ) : (
                <motion.div key="view" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">{debt.title}</p>
              <div className="flex items-center gap-2">
                <button onClick={() => startEditDebt(debt)} className="text-muted-foreground hover:text-primary"><Edit3 size={14} /></button>
                <button onClick={() => removeDebt(debt.id)} className="text-muted-foreground hover:text-expense"><Trash2 size={14} /></button>
              </div>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{t("Осталось", "Remaining")}: {currency}{fmt(remaining)}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            {debt.dueDate && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><CalendarDays size={10} /> {t("Срок", "Due")}: {formatDate(debt.dueDate)}</span>
                <span>{currency}{dailyPayment.toFixed(0)}/{t("день", "day")}</span>
              </div>
            )}
            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>

            {/* Inline recommendation */}
            {isActive && recommended > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className="flex gap-2">
                  <button
                    onClick={() => handlePayDebt(debt.id, recommended)}
                    className="flex-1 py-2 rounded-xl text-xs font-semibold bg-income/10 text-income"
                  >
                    {t(`Отложил ${currency}${recommended.toFixed(0)}`, `Saved ${currency}${recommended.toFixed(0)}`)}
                  </button>
                  <button
                    onClick={() => {
                      setCustomDebtId(customDebtId === debt.id ? null : debt.id);
                      setCustomDebtAmount("");
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground hover:text-foreground"
                  >
                    <Edit3 size={12} className="inline mr-1" />
                    {t("Другая сумма", "Other amount")}
                  </button>
                </div>
                <AnimatePresence>
                  {customDebtId === debt.id && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex gap-2">
                      <input
                        type="number"
                        value={customDebtAmount}
                        onChange={(e) => setCustomDebtAmount(e.target.value)}
                        placeholder={t("Сумма", "Amount")}
                        className="flex-1 bg-secondary text-foreground text-xs rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
                      />
                      <button
                        onClick={() => {
                          const val = Number(customDebtAmount);
                          if (val <= 0) return;
                          handlePayDebt(debt.id, val, val < recommended);
                          setCustomDebtId(null);
                          setCustomDebtAmount("");
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground"
                      >
                        OK
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}

      {/* Paid debts history */}
      {paidDebts.length > 0 && (
        <div className="space-y-2">
          <button
            onClick={() => setShowPaidDebts(!showPaidDebts)}
            className="w-full card-glass p-3 flex items-center justify-between text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 size={16} className="text-income" />
              {t(`Погашенные долги (${paidDebts.length})`, `Paid Debts (${paidDebts.length})`)}
            </span>
            {showPaidDebts ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
          <AnimatePresence>
            {showPaidDebts && paidDebts.map((debt) => (
              <motion.div
                key={debt.id}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="card-glass p-3 space-y-2 border border-income/20"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-income" />
                    <p className="text-sm font-semibold text-foreground">{debt.title}</p>
                  </div>
                  <button onClick={() => removeDebt(debt.id)} className="text-muted-foreground hover:text-expense"><Trash2 size={14} /></button>
                </div>
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t("Сумма", "Amount")}: {currency}{fmt(debt.totalAmount)}</span>
                  <span className="text-income font-semibold">{t("✅ Погашен", "✅ Paid")}</span>
                </div>
                <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                  <div className="h-full bg-income rounded-full" style={{ width: "100%" }} />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Goal list with inline recommendations */}
      {goals.map((goal) => {
        const remaining = goal.targetAmount - goal.savedAmount;
        const progress = goal.targetAmount > 0 ? (goal.savedAmount / goal.targetAmount) * 100 : 0;
        const daysLeft = goal.dueDate ? getDaysLeft(goal.dueDate) : null;
        const dailySaving = daysLeft && remaining > 0 ? remaining / daysLeft : 0;
        const recommended = dailySaving > 0 ? dailySaving : allocation.dailyGoalPayment;
        const isActive = remaining > 0;

        return (
          <motion.div key={goal.id} layout className="card-glass p-3 space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Star size={12} className="text-warning" /> {goal.title}</p>
              <div className="flex items-center"><ShareResultButton draft={{ resultType: "goal", title: `${t("Финансовая цель", "Financial goal")}: ${goal.title}`, data: { [t("Прогресс", "Progress")]: `${Math.round(progress)}%`, [t("Накоплено", "Saved")]: `${currency}${fmt(goal.savedAmount)}`, [t("Цель", "Target")]: `${currency}${fmt(goal.targetAmount)}` }, sourcePath: "/" }} /><button onClick={() => removeGoal(goal.id)} className="text-muted-foreground hover:text-expense"><Trash2 size={14} /></button></div>
            </div>
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>{t("Осталось", "Remaining")}: {currency}{fmt(remaining)}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            {goal.dueDate && (
              <div className="flex justify-between text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><CalendarDays size={10} /> {t("Срок", "Due")}: {formatDate(goal.dueDate)}</span>
                <span>{currency}{dailySaving.toFixed(0)}/{t("день", "day")}</span>
              </div>
            )}
            <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
              <div className="h-full bg-warning rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>

            {/* Inline recommendation */}
            {isActive && recommended > 0 && (
              <div className="pt-1 space-y-1.5">
                <div className="flex gap-2">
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
                      setCustomGoalId(customGoalId === goal.id ? null : goal.id);
                      setCustomGoalAmount("");
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground hover:text-foreground"
                  >
                    <Edit3 size={12} className="inline mr-1" />
                    {t("Другая сумма", "Other amount")}
                  </button>
                </div>
                <AnimatePresence>
                  {customGoalId === goal.id && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="flex gap-2">
                      <input
                        type="number"
                        value={customGoalAmount}
                        onChange={(e) => setCustomGoalAmount(e.target.value)}
                        placeholder={t("Сумма", "Amount")}
                        className="flex-1 bg-secondary text-foreground text-xs rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
                      />
                      <button
                        onClick={() => {
                          const val = Number(customGoalAmount);
                          if (val <= 0) return;
                          addToGoal(goal.id, val);
                          if (val < recommended) {
                            toast.success(t("Ты отложил меньше, но это лучше, чем ничего!", "You saved less, but it's better than nothing!"));
                          } else {
                            toast.success(t("Отлично! Сумма добавлена к цели!", "Great! Amount added to goal!"));
                          }
                          setCustomGoalId(null);
                          setCustomGoalAmount("");
                        }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold bg-warning text-warning-foreground"
                      >
                        OK
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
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

      <div className="pt-2 border-t border-border">
        <SharedDebts />
      </div>
    </div>
  );
};


export default DebtManager;
