import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Archive, CalendarDays, Pencil, Plus, Sparkles, Trash2, Trophy, X } from "lucide-react";
import { toast } from "sonner";
import { useFinance, type SavingsGoal } from "@/contexts/FinanceContext";
import { daysLeft, isSettled, progressPercent, recommendedDaily, remainingAmount } from "@/lib/finance/plan";
import { ShareResultButton } from "@/components/chat/ShareResultButton";
import { AnimatedNumber, ConfirmDialog, EmptyNote, ProgressBar } from "./parts";
import { PaymentHistory } from "./PaymentHistory";
import { formatDue } from "./PersonalDebts";

type Draft = { title: string; amount: string; dueDate: string };
const EMPTY: Draft = { title: "", amount: "", dueDate: "" };

function GoalForm({ draft, onChange, onSubmit, onCancel, submitLabel, heading }: { draft: Draft; onChange: (draft: Draft) => void; onSubmit: () => void; onCancel: () => void; submitLabel: string; heading: string }) {
  const { t } = useFinance();
  return (
    <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className="fin-item space-y-2.5 p-3.5" data-testid="goal-form">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{heading}</p>
        <button type="button" onClick={onCancel} aria-label={t("Закрыть", "Close")} className="text-muted-foreground"><X size={16} /></button>
      </div>
      <input className="fin-input" aria-label={t("Название цели", "Goal name")} placeholder={t("Название цели", "Goal name")} value={draft.title} maxLength={120} onChange={(e) => onChange({ ...draft, title: e.target.value })} />
      <input className="fin-input" aria-label={t("Сумма цели", "Goal amount")} placeholder={t("Нужная сумма", "Target amount")} type="number" inputMode="numeric" min="1" value={draft.amount} onChange={(e) => onChange({ ...draft, amount: e.target.value })} />
      <label className="block text-[11px] text-muted-foreground">
        {t("Дедлайн (необязательно)", "Deadline (optional)")}
        <input className="fin-input mt-1" type="date" value={draft.dueDate} onChange={(e) => onChange({ ...draft, dueDate: e.target.value })} />
      </label>
      <button type="submit" className="fin-solid w-full rounded-xl py-2.5 text-sm font-semibold">{submitLabel}</button>
    </motion.form>
  );
}

/** Shown once when a contribution completes a goal. */
function GoalCelebration({ goal, onArchive, onClose }: { goal: SavingsGoal; onArchive: () => void; onClose: () => void }) {
  const { t, currency, fmt } = useFinance();
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fin-goal fixed inset-0 z-[90] grid place-items-center bg-background/80 p-6 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={t("Цель достигнута", "Goal reached")} data-testid="goal-celebration">
      <motion.div initial={{ scale: 0.8, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, opacity: 0 }} transition={{ type: "spring", stiffness: 220, damping: 18 }} className="fin-card relative w-full max-w-xs overflow-hidden p-6 text-center">
        {Array.from({ length: 14 }).map((_, i) => (
          <motion.span key={i} aria-hidden className="absolute left-1/2 top-16 h-1.5 w-1.5 rounded-full" style={{ background: "hsl(var(--fin))" }}
            initial={{ x: 0, y: 0, opacity: 1 }} animate={{ x: Math.cos((i / 14) * Math.PI * 2) * 130, y: Math.sin((i / 14) * Math.PI * 2) * 110, opacity: 0 }} transition={{ duration: 1.3, delay: 0.15, repeat: Infinity, repeatDelay: 0.8 }} />
        ))}
        <motion.div animate={{ rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] }} transition={{ duration: 1.6, repeat: Infinity }} className="fin-icon mx-auto !h-20 !w-20 !rounded-full"><Trophy size={36} /></motion.div>
        <p className="mt-4 text-xs uppercase tracking-[0.2em] text-muted-foreground">{t("Цель достигнута", "Goal reached")}</p>
        <p className="mt-1 text-xl font-extrabold text-foreground">{goal.title}</p>
        <p className="fin-text mt-1 text-2xl font-extrabold">{currency}{fmt(goal.targetAmount)}</p>
        <button type="button" onClick={onArchive} className="fin-solid mt-5 w-full rounded-xl py-3 text-sm font-semibold">{t("Перенести в архив", "Move to archive")}</button>
        <button type="button" onClick={onClose} className="mt-2 w-full rounded-xl py-2.5 text-sm font-medium text-muted-foreground">{t("Оставить в списке", "Keep in the list")}</button>
      </motion.div>
    </motion.div>
  );
}

export default function Goals({ goals }: { goals: SavingsGoal[] }) {
  const { addGoal, updateGoal, removeGoal, addToGoal, setGoalArchived, allocation, currency, fmt, t, language } = useFinance();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customId, setCustomId] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [celebrateId, setCelebrateId] = useState<string | null>(null);
  const celebrated = goals.find((goal) => goal.id === celebrateId);

  const valid = (d: Draft) => d.title.trim() && Number(d.amount) > 0;

  const submitNew = () => {
    if (!valid(draft)) { toast.error(t("Укажите название и сумму", "Fill in the name and amount")); return; }
    addGoal(draft.title.trim(), Math.round(Number(draft.amount)), draft.dueDate || undefined);
    setDraft(EMPTY); setAdding(false);
  };

  const submitEdit = async (goal: SavingsGoal) => {
    if (!valid(draft)) { toast.error(t("Укажите название и сумму", "Fill in the name and amount")); return; }
    const ok = await updateGoal(goal.id, { title: draft.title.trim(), targetAmount: Math.round(Number(draft.amount)), dueDate: draft.dueDate });
    if (!ok) { toast.error(t("Не удалось сохранить цель", "Could not save the goal")); return; }
    toast.success(t("Цель обновлена", "Goal updated"));
    setEditingId(null); setDraft(EMPTY);
  };

  const contribute = async (goal: SavingsGoal, amount: number, recommended: number) => {
    if (busyId) return;
    setBusyId(goal.id);
    const ok = await addToGoal(goal.id, amount);
    setBusyId(null);
    if (!ok) { toast.error(t("Не удалось записать взнос", "Could not record the contribution")); return; }
    setCustomId(null); setCustomAmount("");
    if (amount >= remainingAmount(goal.targetAmount, goal.savedAmount)) setCelebrateId(goal.id);
    else if (recommended > 0 && amount < recommended) toast.success(t("Меньше рекомендованного, но это шаг вперёд", "Less than recommended, but still a step forward"));
    else toast.success(t("Сумма добавлена к цели", "Amount added to the goal"));
  };

  return (
    <>
      {goals.length === 0 && !adding && <EmptyNote>{t("Целей пока нет", "No goals yet")}</EmptyNote>}

      {goals.map((goal) => {
        const left = remainingAmount(goal.targetAmount, goal.savedAmount);
        const percent = progressPercent(goal.targetAmount, goal.savedAmount);
        const done = isSettled(goal.targetAmount, goal.savedAmount);
        const days = daysLeft(goal.dueDate);
        const recommended = recommendedDaily(goal.targetAmount, goal.savedAmount, goal.dueDate, allocation.dailyGoalPayment);
        if (editingId === goal.id) {
          return <GoalForm key={goal.id} draft={draft} onChange={setDraft} onSubmit={() => submitEdit(goal)} onCancel={() => { setEditingId(null); setDraft(EMPTY); }} submitLabel={t("Сохранить", "Save")} heading={t("Редактировать цель", "Edit goal")} />;
        }
        return (
          <motion.article key={goal.id} layout className="fin-item space-y-3 p-3.5" data-testid="goal-card" data-goal={goal.title}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-foreground">{done && <Sparkles size={13} className="fin-text shrink-0" />}{goal.title}</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  <CalendarDays size={11} /> {goal.dueDate ? `${t("до", "by")} ${formatDue(goal.dueDate, language)}${!done && days ? ` · ${days} ${t("дн.", "d")}` : ""}` : t("без дедлайна", "no deadline")}
                </p>
              </div>
              <div className="flex shrink-0 items-center">
                <ShareResultButton className="h-8 w-8 rounded-full text-muted-foreground" draft={{ resultType: "goal", title: `${t("Финансовая цель", "Financial goal")}: ${goal.title}`, data: { [t("Прогресс", "Progress")]: `${Math.round(percent)}%`, [t("Накоплено", "Saved")]: `${currency}${fmt(goal.savedAmount)}`, [t("Цель", "Target")]: `${currency}${fmt(goal.targetAmount)}` }, sourcePath: "/" }} />
                <button type="button" aria-label={`${t("Редактировать", "Edit")}: ${goal.title}`} onClick={() => { setEditingId(goal.id); setDraft({ title: goal.title, amount: String(goal.targetAmount), dueDate: goal.dueDate || "" }); }} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil size={14} /></button>
                <button type="button" aria-label={`${t("Удалить", "Delete")}: ${goal.title}`} onClick={() => setDeleteId(goal.id)} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-expense/10 hover:text-expense"><Trash2 size={14} /></button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-background/50 px-1 py-2"><p className="text-[10px] text-muted-foreground">{t("Накоплено", "Saved")}</p><p className="fin-text truncate text-sm font-bold" data-testid="goal-saved"><AnimatedNumber value={goal.savedAmount} format={(v) => `${currency}${fmt(v)}`} /></p></div>
              <div className="rounded-xl bg-background/50 px-1 py-2"><p className="text-[10px] text-muted-foreground">{t("Осталось", "Left")}</p><p className="truncate text-sm font-bold text-foreground" data-testid="goal-left"><AnimatedNumber value={left} format={(v) => `${currency}${fmt(v)}`} /></p></div>
              <div className="rounded-xl bg-background/50 px-1 py-2"><p className="text-[10px] text-muted-foreground">{t("Цель", "Target")}</p><p className="truncate text-sm font-bold text-foreground">{currency}{fmt(goal.targetAmount)}</p></div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1"><ProgressBar percent={percent} label={`${t("Накоплено", "Saved")}: ${goal.title}`} /></div>
              <span className="w-9 text-right text-xs font-bold text-foreground" data-testid="goal-percent">{percent.toFixed(0)}%</span>
            </div>

            {done ? (
              <button type="button" onClick={() => setGoalArchived(goal.id, true)} className="fin-solid flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold"><Archive size={14} /> {t("Цель достигнута — в архив", "Goal reached — archive")}</button>
            ) : (
              <>
                {recommended > 0 && <p className="text-[11px] text-muted-foreground">{t("Рекомендуется откладывать в день", "Recommended to save per day")}: <span className="font-semibold text-foreground" data-testid="goal-recommended">{currency}{fmt(recommended)}</span></p>}
                <div className="flex gap-2">
                  {recommended > 0 && (
                    <button type="button" disabled={busyId === goal.id} onClick={() => contribute(goal, recommended, recommended)} className="fin-soft flex-1 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-50">
                      {t("Отложил", "Saved")} {currency}{fmt(recommended)}
                    </button>
                  )}
                  <button type="button" onClick={() => { setCustomId(customId === goal.id ? null : goal.id); setCustomAmount(""); }} className="flex-1 rounded-xl bg-secondary py-2.5 text-xs font-semibold text-foreground">{t("Другая сумма", "Other amount")}</button>
                </div>
                <AnimatePresence initial={false}>
                  {customId === goal.id && (
                    <motion.form initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex gap-2 overflow-hidden"
                      onSubmit={(event) => { event.preventDefault(); const value = Math.round(Number(customAmount)); if (!(value > 0)) return; contribute(goal, Math.min(value, left), recommended); }}>
                      <input className="fin-input" type="number" inputMode="numeric" min="1" autoFocus aria-label={t("Сумма взноса", "Contribution amount")} placeholder={`${t("Сумма, до", "Amount, up to")} ${currency}${fmt(left)}`} value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} />
                      <button type="submit" disabled={busyId === goal.id} className="fin-solid shrink-0 rounded-xl px-4 text-xs font-semibold disabled:opacity-50">{t("Отложить", "Save")}</button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </>
            )}
            <PaymentHistory kind="goal" id={goal.id} paid={goal.savedAmount} />
          </motion.article>
        );
      })}

      <AnimatePresence initial={false}>
        {adding
          ? <GoalForm draft={draft} onChange={setDraft} onSubmit={submitNew} onCancel={() => { setAdding(false); setDraft(EMPTY); }} submitLabel={t("Добавить", "Add")} heading={t("Новая цель", "New goal")} />
          : <button type="button" onClick={() => { setEditingId(null); setDraft(EMPTY); setAdding(true); }} className="fin-soft flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-semibold"><Plus size={15} /> {t("Добавить цель", "Add goal")}</button>}
      </AnimatePresence>

      <AnimatePresence>
        {celebrated && <GoalCelebration goal={celebrated} onClose={() => setCelebrateId(null)} onArchive={() => { setGoalArchived(celebrated.id, true); setCelebrateId(null); }} />}
      </AnimatePresence>

      <ConfirmDialog open={!!deleteId} title={t("Удалить цель?", "Delete this goal?")} description={t("Цель и история взносов будут удалены без возможности восстановления.", "The goal and its contribution history will be removed permanently.")}
        confirmLabel={t("Удалить", "Delete")} cancelLabel={t("Отмена", "Cancel")} onClose={() => setDeleteId(null)} onConfirm={() => { if (deleteId) removeGoal(deleteId); setDeleteId(null); }} />
    </>
  );
}
