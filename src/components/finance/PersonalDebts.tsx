import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CalendarDays, Pencil, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useFinance, type Debt } from "@/contexts/FinanceContext";
import { daysLeft, isOverdue, progressPercent, recommendedDaily, remainingAmount } from "@/lib/finance/plan";
import { AnimatedNumber, ConfirmDialog, EmptyNote, ProgressBar } from "./parts";
import { PaymentHistory } from "./PaymentHistory";

export function formatDue(iso: string, language: string) {
  return new Date(iso).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", year: "numeric" });
}

type Draft = { title: string; amount: string; dueDate: string };
const EMPTY: Draft = { title: "", amount: "", dueDate: "" };

function DebtForm({ draft, onChange, onSubmit, onCancel, submitLabel, heading }: { draft: Draft; onChange: (draft: Draft) => void; onSubmit: () => void; onCancel: () => void; submitLabel: string; heading: string }) {
  const { t } = useFinance();
  return (
    <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={(event) => { event.preventDefault(); onSubmit(); }} className="fin-item space-y-2.5 p-3.5" data-testid="debt-form">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-foreground">{heading}</p>
        <button type="button" onClick={onCancel} aria-label={t("Закрыть", "Close")} className="text-muted-foreground"><X size={16} /></button>
      </div>
      <input className="fin-input" aria-label={t("Описание долга", "Debt description")} placeholder={t("Описание (кому и за что)", "Description")} value={draft.title} maxLength={120} onChange={(e) => onChange({ ...draft, title: e.target.value })} />
      <input className="fin-input" aria-label={t("Сумма долга", "Debt amount")} placeholder={t("Сумма", "Amount")} type="number" inputMode="numeric" min="1" value={draft.amount} onChange={(e) => onChange({ ...draft, amount: e.target.value })} />
      <label className="block text-[11px] text-muted-foreground">
        {t("Срок погашения", "Due date")}
        <input className="fin-input mt-1" type="date" value={draft.dueDate} onChange={(e) => onChange({ ...draft, dueDate: e.target.value })} />
      </label>
      <button type="submit" className="fin-solid w-full rounded-xl py-2.5 text-sm font-semibold">{submitLabel}</button>
    </motion.form>
  );
}

export default function PersonalDebts({ debts }: { debts: Debt[] }) {
  const { addDebt, updateDebt, removeDebt, payDebt, allocation, currency, fmt, t, language } = useFinance();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [customId, setCustomId] = useState<string | null>(null);
  const [customAmount, setCustomAmount] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const valid = (d: Draft) => d.title.trim() && Number(d.amount) > 0 && d.dueDate;

  const submitNew = () => {
    if (!valid(draft)) { toast.error(t("Укажите описание, сумму и срок", "Fill in description, amount and due date")); return; }
    addDebt(draft.title.trim(), Math.round(Number(draft.amount)), draft.dueDate);
    setDraft(EMPTY); setAdding(false);
  };

  const submitEdit = (debt: Debt) => {
    if (!valid(draft)) { toast.error(t("Укажите описание, сумму и срок", "Fill in description, amount and due date")); return; }
    const total = Math.round(Number(draft.amount));
    if (total < debt.paidAmount) { toast.error(t("Сумма не может быть меньше уже погашенной", "Amount cannot be below what is already paid")); return; }
    updateDebt(debt.id, { title: draft.title.trim(), totalAmount: total, dueDate: draft.dueDate });
    toast.success(t("Долг обновлён", "Debt updated"));
    setEditingId(null); setDraft(EMPTY);
  };

  const pay = async (debt: Debt, amount: number, recommended: number) => {
    if (busyId) return;
    setBusyId(debt.id);
    const ok = await payDebt(debt.id, amount);
    setBusyId(null);
    if (!ok) { toast.error(t("Не удалось записать платёж", "Could not record the payment")); return; }
    setCustomId(null); setCustomAmount("");
    if (amount >= remainingAmount(debt.totalAmount, debt.paidAmount)) toast.success(t("Долг полностью погашен! Он перенесён в архив.", "Debt fully paid! It moved to the archive."));
    else if (recommended > 0 && amount < recommended) toast.success(t("Меньше рекомендованного, но это шаг вперёд", "Less than recommended, but still a step forward"));
    else toast.success(t("Платёж записан", "Payment recorded"));
  };

  return (
    <>
      {debts.length === 0 && !adding && <EmptyNote>{t("Активных долгов нет", "No active debts")}</EmptyNote>}

      {debts.map((debt) => {
        const left = remainingAmount(debt.totalAmount, debt.paidAmount);
        const percent = progressPercent(debt.totalAmount, debt.paidAmount);
        const days = daysLeft(debt.dueDate);
        const recommended = recommendedDaily(debt.totalAmount, debt.paidAmount, debt.dueDate, allocation.dailyDebtPayment);
        if (editingId === debt.id) {
          return <DebtForm key={debt.id} draft={draft} onChange={setDraft} onSubmit={() => submitEdit(debt)} onCancel={() => { setEditingId(null); setDraft(EMPTY); }} submitLabel={t("Сохранить", "Save")} heading={t("Редактировать долг", "Edit debt")} />;
        }
        return (
          <motion.article key={debt.id} layout className="fin-item space-y-3 p-3.5" data-testid="debt-card" data-debt={debt.title}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground">{debt.title}</p>
                {debt.dueDate && (
                  <p className={`mt-0.5 flex items-center gap-1 text-[11px] ${isOverdue(debt.dueDate) ? "text-expense" : "text-muted-foreground"}`}>
                    <CalendarDays size={11} /> {isOverdue(debt.dueDate) ? t("Срок прошёл", "Overdue") : t("до", "by")} {formatDue(debt.dueDate, language)}{!isOverdue(debt.dueDate) && days ? ` · ${days} ${t("дн.", "d")}` : ""}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button type="button" aria-label={`${t("Редактировать", "Edit")}: ${debt.title}`} onClick={() => { setEditingId(debt.id); setDraft({ title: debt.title, amount: String(debt.totalAmount), dueDate: debt.dueDate }); }} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil size={14} /></button>
                <button type="button" aria-label={`${t("Удалить", "Delete")}: ${debt.title}`} onClick={() => setDeleteId(debt.id)} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-expense/10 hover:text-expense"><Trash2 size={14} /></button>
              </div>
            </div>

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("Осталось", "Remaining")}</p>
                <p className="fin-text text-2xl font-extrabold leading-none" data-testid="debt-remaining"><AnimatedNumber value={left} format={(v) => `${currency}${fmt(v)}`} /></p>
              </div>
              <p className="text-right text-[11px] text-muted-foreground">
                {t("погашено", "paid")} {currency}{fmt(debt.paidAmount)} {t("из", "of")} {currency}{fmt(debt.totalAmount)}<br />
                <span className="font-semibold text-foreground">{percent.toFixed(0)}%</span>
              </p>
            </div>
            <ProgressBar percent={percent} label={`${t("Погашено", "Paid")}: ${debt.title}`} />

            {recommended > 0 && (
              <p className="text-[11px] text-muted-foreground">{t("Рекомендуется в день", "Recommended per day")}: <span className="font-semibold text-foreground" data-testid="debt-recommended">{currency}{fmt(recommended)}</span></p>
            )}

            <div className="flex gap-2">
              {recommended > 0 && (
                <button type="button" disabled={busyId === debt.id} onClick={() => pay(debt, recommended, recommended)} className="fin-soft flex-1 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-50">
                  {t("Внёс", "Paid")} {currency}{fmt(recommended)}
                </button>
              )}
              <button type="button" onClick={() => { setCustomId(customId === debt.id ? null : debt.id); setCustomAmount(""); }} className="flex-1 rounded-xl bg-secondary py-2.5 text-xs font-semibold text-foreground">
                {t("Другая сумма", "Other amount")}
              </button>
            </div>
            <AnimatePresence initial={false}>
              {customId === debt.id && (
                <motion.form initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="flex gap-2 overflow-hidden"
                  onSubmit={(event) => { event.preventDefault(); const value = Math.round(Number(customAmount)); if (!(value > 0)) return; pay(debt, Math.min(value, left), recommended); }}>
                  <input className="fin-input" type="number" inputMode="numeric" min="1" autoFocus aria-label={t("Сумма платежа", "Payment amount")} placeholder={`${t("Сумма, до", "Amount, up to")} ${currency}${fmt(left)}`} value={customAmount} onChange={(e) => setCustomAmount(e.target.value)} />
                  <button type="submit" disabled={busyId === debt.id} className="fin-solid shrink-0 rounded-xl px-4 text-xs font-semibold disabled:opacity-50">{t("Внести", "Pay")}</button>
                </motion.form>
              )}
            </AnimatePresence>
            <PaymentHistory kind="debt" id={debt.id} paid={debt.paidAmount} />
          </motion.article>
        );
      })}

      <AnimatePresence initial={false}>
        {adding
          ? <DebtForm draft={draft} onChange={setDraft} onSubmit={submitNew} onCancel={() => { setAdding(false); setDraft(EMPTY); }} submitLabel={t("Добавить", "Add")} heading={t("Новый долг", "New debt")} />
          : <button type="button" onClick={() => { setEditingId(null); setDraft(EMPTY); setAdding(true); }} className="fin-soft flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-semibold"><Plus size={15} /> {t("Добавить долг", "Add debt")}</button>}
      </AnimatePresence>

      <ConfirmDialog open={!!deleteId} title={t("Удалить долг?", "Delete this debt?")} description={t("Запись и история её платежей будут удалены без возможности восстановления.", "The record and its payment history will be removed permanently.")}
        confirmLabel={t("Удалить", "Delete")} cancelLabel={t("Отмена", "Cancel")} onClose={() => setDeleteId(null)} onConfirm={() => { if (deleteId) removeDebt(deleteId); setDeleteId(null); }} />
    </>
  );
}
