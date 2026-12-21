// Pure rules for debts and savings goals: the same numbers the cards show and the payments use.
const DAY = 24 * 60 * 60 * 1000;

export function daysLeft(dueDate: string | null | undefined, now: Date = new Date()): number | null {
  if (!dueDate) return null;
  const due = new Date(dueDate).getTime();
  if (Number.isNaN(due)) return null;
  return Math.max(1, Math.ceil((due - now.getTime()) / DAY));
}

export function isOverdue(dueDate: string | null | undefined, now: Date = new Date()): boolean {
  if (!dueDate) return false;
  const due = new Date(dueDate).getTime();
  return !Number.isNaN(due) && due + DAY < now.getTime();
}

export function remainingAmount(total: number, paid: number): number {
  return Math.max(0, Number(total || 0) - Number(paid || 0));
}

export function progressPercent(total: number, paid: number): number {
  if (!(total > 0)) return 0;
  return Math.max(0, Math.min(100, (Number(paid || 0) / total) * 100));
}

/** Whole amount to set aside today: what is left spread over the days to the deadline, else the budget fallback. Never more than what is left. */
export function recommendedDaily(total: number, paid: number, dueDate: string | null | undefined, fallbackDaily = 0, now: Date = new Date()): number {
  const left = remainingAmount(total, paid);
  if (left <= 0) return 0;
  const days = daysLeft(dueDate, now);
  const raw = days ? left / days : fallbackDaily;
  if (!(raw > 0)) return 0;
  return Math.min(left, Math.max(1, Math.round(raw)));
}

/** What a payment really adds: never negative and never past the total. */
export function appliedPayment(total: number, paid: number, amount: number): number {
  if (!(amount > 0)) return 0;
  return Math.min(amount, remainingAmount(total, paid));
}

export function isSettled(total: number, paid: number): boolean {
  return total > 0 && paid >= total;
}

export type SocialDebtState = "invited" | "link" | "private" | "confirmed" | "awaiting_close" | "completed" | "revoked";

export function socialDebtState(debt: { status: string; debtor_user_id: string | null; pending_debtor_id?: string | null; invite_token: string | null }): SocialDebtState {
  if (debt.status === "completed") return "completed";
  if (debt.status === "revoked") return "revoked";
  if (debt.status === "pending_confirmation") return "awaiting_close";
  if (debt.debtor_user_id) return "confirmed";
  if (debt.pending_debtor_id) return "invited";
  return debt.invite_token ? "link" : "private";
}

/** A debt counts as the other person's obligation only after they agreed. */
export function isAgreedDebt(debt: { status: string; debtor_user_id: string | null }): boolean {
  return !!debt.debtor_user_id && (debt.status === "active" || debt.status === "pending_confirmation");
}
