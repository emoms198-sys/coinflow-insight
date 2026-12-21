import { useEffect, useMemo, useState } from "react";
import { Archive, CreditCard, Target, Users } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { isAgreedDebt, isSettled, remainingAmount } from "@/lib/finance/plan";
import { FinSection } from "./parts";
import PersonalDebts from "./PersonalDebts";
import Goals from "./Goals";
import SocialDebts from "./SocialDebts";
import FinanceArchive from "./FinanceArchive";
import { useSharedDebts } from "./useSharedDebts";

type SectionId = "debts" | "goals" | "social" | "archive";
const STORAGE_KEY = "cube.finance.sections";

function readOpen(): Record<string, boolean> {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}"); } catch { return {}; }
}

/** Debts, goals, social debts and the archive on the home screen: compact headers that open into full management. */
export default function FinanceSections() {
  const { debts, goals, currency, fmt, t } = useFinance();
  const shared = useSharedDebts();
  const [open, setOpen] = useState<Record<string, boolean>>(readOpen);
  useEffect(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(open)); } catch { /* the layout preference is optional */ } }, [open]);
  const toggle = (id: SectionId) => setOpen((prev) => ({ ...prev, [id]: !prev[id] }));

  const view = useMemo(() => {
    const activeDebts = debts.filter((debt) => !isSettled(debt.totalAmount, debt.paidAmount));
    const paidDebts = debts.filter((debt) => isSettled(debt.totalAmount, debt.paidAmount));
    const activeGoals = goals.filter((goal) => !goal.archivedAt);
    const archivedGoals = goals.filter((goal) => goal.archivedAt);
    const activeSocial = shared.debts.filter((debt) => debt.status === "active" || debt.status === "pending_confirmation");
    const archivedSocial = shared.debts.filter((debt) => debt.status === "completed" || debt.status === "revoked");
    const agreed = activeSocial.filter(isAgreedDebt);
    const left = (rows: typeof agreed) => rows.reduce((sum, debt) => sum + remainingAmount(debt.amount, debt.paid_amount), 0);
    const pendingPayments = new Set(shared.payments.filter((payment) => payment.status === "pending").map((payment) => payment.debt_id));
    const attention = activeSocial.filter((debt) =>
      (debt.pending_debtor_id === shared.uid && !debt.debtor_user_id)
      || (debt.creditor_user_id === shared.uid && (pendingPayments.has(debt.id) || debt.status === "pending_confirmation"))
      || (debt.debtor_user_id === shared.uid && !!debt.pending_terms)).length;
    return {
      activeDebts, paidDebts, activeGoals, archivedGoals, activeSocial, archivedSocial, attention,
      debtLeft: activeDebts.reduce((sum, debt) => sum + remainingAmount(debt.totalAmount, debt.paidAmount), 0),
      goalSaved: activeGoals.reduce((sum, goal) => sum + goal.savedAmount, 0),
      goalTarget: activeGoals.reduce((sum, goal) => sum + goal.targetAmount, 0),
      owedToMe: left(agreed.filter((debt) => debt.creditor_user_id === shared.uid)),
      iOwe: left(agreed.filter((debt) => debt.debtor_user_id === shared.uid)),
    };
  }, [debts, goals, shared.debts, shared.payments, shared.uid]);

  const rub = (value: number) => `${Math.round(value).toLocaleString("ru-RU")} ₽`;
  const archiveCount = view.paidDebts.length + view.archivedGoals.length + view.archivedSocial.length;

  return (
    <div className="space-y-3" data-testid="finance-sections">
      <FinSection id="debts" tone="debt" icon={CreditCard} title={t("Личные долги", "Personal debts")} open={!!open.debts} onToggle={() => toggle("debts")}
        summary={view.activeDebts.length ? `${view.activeDebts.length} · ${t("осталось", "left")} ${currency}${fmt(view.debtLeft)}` : t("Долгов нет", "No debts")}>
        <PersonalDebts debts={view.activeDebts} />
      </FinSection>

      <FinSection id="goals" tone="goal" icon={Target} title={t("Финансовые цели", "Financial goals")} open={!!open.goals} onToggle={() => toggle("goals")}
        summary={view.activeGoals.length ? `${view.activeGoals.length} · ${currency}${fmt(view.goalSaved)} ${t("из", "of")} ${currency}${fmt(view.goalTarget)}` : t("Добавьте первую цель", "Add your first goal")}>
        <Goals goals={view.activeGoals} />
      </FinSection>

      <FinSection id="social" tone="social" icon={Users} title={t("Социальные долги", "Social debts")} badge={view.attention} open={!!open.social} onToggle={() => toggle("social")}
        summary={view.activeSocial.length ? `${t("мне должны", "owed to me")} ${rub(view.owedToMe)} · ${t("я должен", "I owe")} ${rub(view.iOwe)}` : t("Взаимные долги с подтверждением обеих сторон", "Mutual debts confirmed by both sides")}>
        <SocialDebts data={shared} debts={view.activeSocial} />
      </FinSection>

      <FinSection id="archive" tone="archive" icon={Archive} title={t("Архив", "Archive")} open={!!open.archive} onToggle={() => toggle("archive")}
        summary={archiveCount ? `${t("Записей", "Records")}: ${archiveCount}` : t("Погашенные долги и достигнутые цели", "Paid debts and reached goals")}>
        <FinanceArchive debts={view.paidDebts} goals={view.archivedGoals} social={view.archivedSocial} data={shared} />
      </FinSection>
    </div>
  );
}
