import { useState } from "react";
import { CheckCircle2, RotateCcw, Trash2, Trophy, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useFinance, type Debt, type SavingsGoal } from "@/contexts/FinanceContext";
import { ConfirmDialog, EmptyNote } from "./parts";
import { PaymentHistory } from "./PaymentHistory";
import type { SharedDebt, SharedDebtsData } from "./useSharedDebts";

export default function FinanceArchive({ debts, goals, social, data }: { debts: Debt[]; goals: SavingsGoal[]; social: SharedDebt[]; data: SharedDebtsData }) {
  const { t, currency, fmt, removeDebt, removeGoal, setGoalArchived, language } = useFinance();
  const [confirm, setConfirm] = useState<{ title: string; run: () => void } | null>(null);
  const date = (iso: string) => new Date(iso).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", year: "numeric" });
  const row = "fin-item flex items-start gap-3 p-3";
  const remove = "grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-expense/10 hover:text-expense";

  if (!debts.length && !goals.length && !social.length) return <EmptyNote>{t("Здесь появятся погашенные долги и достигнутые цели", "Paid debts and reached goals will appear here")}</EmptyNote>;

  return (
    <>
      {debts.map((debt) => (
        <article key={debt.id} className={row} data-testid="archive-debt" data-title={debt.title}>
          <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-income" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm font-semibold text-foreground">{debt.title}</p>
            <p className="text-[11px] text-muted-foreground">{t("Долг погашен", "Debt paid")} · {currency}{fmt(debt.totalAmount)}</p>
            <PaymentHistory kind="debt" id={debt.id} paid={debt.paidAmount} />
          </div>
          <button type="button" aria-label={`${t("Удалить", "Delete")}: ${debt.title}`} className={remove} onClick={() => setConfirm({ title: t("Удалить запись из архива?", "Delete this archived record?"), run: () => removeDebt(debt.id) })}><Trash2 size={14} /></button>
        </article>
      ))}
      {goals.map((goal) => (
        <article key={goal.id} className={row} data-testid="archive-goal" data-title={goal.title}>
          <Trophy size={18} className="mt-0.5 shrink-0 text-gold" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="truncate text-sm font-semibold text-foreground">{goal.title}</p>
            <p className="text-[11px] text-muted-foreground">{t("Цель", "Goal")} · {currency}{fmt(goal.savedAmount)} {t("из", "of")} {currency}{fmt(goal.targetAmount)}{goal.archivedAt ? ` · ${date(goal.archivedAt)}` : ""}</p>
            <PaymentHistory kind="goal" id={goal.id} paid={goal.savedAmount} />
          </div>
          <button type="button" aria-label={`${t("Вернуть из архива", "Restore")}: ${goal.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground" onClick={() => setGoalArchived(goal.id, false)}><RotateCcw size={14} /></button>
          <button type="button" aria-label={`${t("Удалить", "Delete")}: ${goal.title}`} className={remove} onClick={() => setConfirm({ title: t("Удалить запись из архива?", "Delete this archived record?"), run: () => removeGoal(goal.id) })}><Trash2 size={14} /></button>
        </article>
      ))}
      {social.map((debt) => (
        <article key={debt.id} className={row} data-testid="archive-social" data-title={debt.description}>
          <Users size={18} className="mt-0.5 shrink-0 text-income" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{debt.description}</p>
            <p className="text-[11px] text-muted-foreground">
              {t("Социальный долг", "Social debt")} · {Math.round(Number(debt.amount)).toLocaleString("ru-RU")} ₽ · {debt.status === "completed" ? t("закрыт", "closed") : t("отозван", "revoked")}{debt.closed_at ? ` · ${date(debt.closed_at)}` : ""}
            </p>
          </div>
          {debt.creditor_user_id === data.uid && (
            <button type="button" aria-label={`${t("Удалить", "Delete")}: ${debt.description}`} className={remove} onClick={() => setConfirm({ title: t("Удалить запись из архива?", "Delete this archived record?"), run: async () => {
              const { error } = await supabase.from("shared_debts").delete().eq("id", debt.id);
              if (error) toast.error(t("Не удалось удалить запись", "Could not delete the record")); else data.reload();
            } })}><Trash2 size={14} /></button>
          )}
        </article>
      ))}
      <ConfirmDialog open={!!confirm} title={confirm?.title ?? ""} description={t("Восстановить её будет нельзя.", "It cannot be restored.")} confirmLabel={t("Удалить", "Delete")} cancelLabel={t("Отмена", "Cancel")} onClose={() => setConfirm(null)} onConfirm={() => { confirm?.run(); setConfirm(null); }} />
    </>
  );
}
