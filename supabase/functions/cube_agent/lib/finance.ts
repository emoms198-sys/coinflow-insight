// Deterministic money maths for Cube AI. Amounts are whole units (Cube stores integers only).

export interface TxRow { type: string; category: string | null; amount: unknown; currency: string | null }

export function toInt(value: unknown): number {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? n : 0;
}

export interface CurrencySummary {
  income: number; expense: number; net: number; count: number;
  expenseByCategory: Record<string, number>; incomeByCategory: Record<string, number>;
}

export function summarize(rows: TxRow[]): Record<string, CurrencySummary> {
  const out: Record<string, CurrencySummary> = {};
  for (const row of rows) {
    const currency = row.currency || "$";
    const s = out[currency] ??= { income: 0, expense: 0, net: 0, count: 0, expenseByCategory: {}, incomeByCategory: {} };
    const amount = toInt(row.amount);
    const category = row.category || "other";
    if (row.type === "income") {
      s.income += amount;
      s.incomeByCategory[category] = (s.incomeByCategory[category] || 0) + amount;
    } else {
      s.expense += amount;
      s.expenseByCategory[category] = (s.expenseByCategory[category] || 0) + amount;
    }
    s.count += 1;
    s.net = s.income - s.expense;
  }
  return out;
}

export function debtRemaining(debt: { total_amount?: unknown; amount?: unknown; paid_amount?: unknown }): number {
  const total = toInt(debt.total_amount) || toInt(debt.amount);
  return Math.max(0, total - toInt(debt.paid_amount));
}

/** Whole units to set aside per day to close `remaining` by the deadline; null without a future deadline. */
export function dailyNeeded(remaining: number, daysLeft: number | null): number | null {
  if (daysLeft === null || daysLeft <= 0 || remaining <= 0) return null;
  return Math.ceil(remaining / daysLeft);
}

/** Percent change from `previous` to `current`, rounded; null when there is no base. */
export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}
