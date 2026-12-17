// Deterministic cross-module overview: the numbers behind summaries and proactive hints.
import { addDays, daysBetween, isHabitScheduledOn, type HabitSchedule } from "./dates.ts";
import { dailyNeeded, debtRemaining, percentChange, summarize, toInt, type TxRow } from "./finance.ts";

export interface Alert { level: "info" | "warn" | "bad"; text: string; screen: string }

export interface OverviewInput {
  today: string; from: string; to: string;
  txs: TxRow[]; prevTxs: TxRow[];
  debts: { id: string; name: string; total_amount?: unknown; amount?: unknown; paid_amount?: unknown; deadline?: string | null }[];
  goals: { id: string; name: string; target_amount: unknown; current_amount: unknown; deadline?: string | null }[];
  habits: (HabitSchedule & { id: string; name: string; completed_dates?: unknown })[];
  openTasks: { id: string; content: string; created_at: string }[];
  words: { total: number; mastered: number };
  lessons: { total: number; completed: number };
}

const money = (n: number, currency: string) => `${n.toLocaleString("ru-RU")} ${currency}`;

export function buildOverview(input: OverviewInput) {
  const { today, from, to } = input;
  const finance = summarize(input.txs);
  const previous = summarize(input.prevTxs);
  const alerts: Alert[] = [];

  for (const [currency, s] of Object.entries(finance)) {
    const change = percentChange(s.expense, previous[currency]?.expense ?? 0);
    if (change !== null && change >= 20) {
      alerts.push({ level: "warn", screen: "dashboard", text: `Расходы выросли на ${change}% к прошлому периоду: ${money(s.expense, currency)} против ${money(previous[currency].expense, currency)}.` });
    }
  }

  const debts = input.debts.map((d) => {
    const remaining = debtRemaining(d);
    const daysLeft = d.deadline ? daysBetween(today, d.deadline) : null;
    return { id: d.id, name: d.name, remaining, deadline: d.deadline ?? null, days_left: daysLeft, daily_needed: dailyNeeded(remaining, daysLeft) };
  });
  for (const d of debts) {
    if (d.remaining <= 0 || d.days_left === null) continue;
    if (d.days_left < 0) alerts.push({ level: "bad", screen: "dashboard", text: `Долг «${d.name}» просрочен на ${-d.days_left} дн., остаток ${d.remaining.toLocaleString("ru-RU")}.` });
    else if (d.days_left <= 7) alerts.push({ level: "warn", screen: "dashboard", text: `До возврата долга «${d.name}» ${d.days_left} дн., остаток ${d.remaining.toLocaleString("ru-RU")}.` });
  }

  const goals = input.goals.map((g) => {
    const target = toInt(g.target_amount);
    const saved = toInt(g.current_amount);
    const daysLeft = g.deadline ? daysBetween(today, g.deadline) : null;
    return { id: g.id, name: g.name, target, saved, percent: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0, deadline: g.deadline ?? null, days_left: daysLeft, daily_needed: dailyNeeded(Math.max(0, target - saved), daysLeft) };
  });
  for (const g of goals) {
    if (g.saved < g.target && g.days_left !== null && g.days_left >= 0 && g.days_left <= 14) {
      alerts.push({ level: "warn", screen: "dashboard", text: `До срока цели «${g.name}» ${g.days_left} дн., накоплено ${g.percent}%.` });
    }
  }

  const days: string[] = [];
  for (let d = from; d <= to && days.length < 370; d = addDays(d, 1)) days.push(d);
  const habits = input.habits.map((h) => {
    const done = Array.isArray(h.completed_dates) ? (h.completed_dates as string[]) : [];
    const planned = days.filter((d) => isHabitScheduledOn(h, d));
    const completed = planned.filter((d) => done.includes(d)).length;
    let missedStreak = 0;
    for (let i = 1; i <= 7; i++) {
      const day = addDays(today, -i);
      if (!isHabitScheduledOn(h, day)) continue;
      if (done.includes(day)) break;
      missedStreak += 1;
    }
    return {
      id: h.id, name: h.name, planned: planned.length, completed,
      rate: planned.length ? Math.round((completed / planned.length) * 100) : null,
      planned_today: isHabitScheduledOn(h, today), done_today: done.includes(today), missed_streak: missedStreak,
    };
  });
  for (const h of habits) {
    if (h.missed_streak >= 3) alerts.push({ level: "warn", screen: "habits", text: `Привычка «${h.name}» не выполняется ${h.missed_streak} дн. подряд.` });
  }

  const staleTasks = input.openTasks.filter((t) => daysBetween(t.created_at.slice(0, 10), today) >= 3);
  if (staleTasks.length) alerts.push({ level: "info", screen: "diary", text: `Невыполненных задач старше трёх дней: ${staleTasks.length}.` });

  const plannedHabits = habits.reduce((s, h) => s + h.planned, 0);
  const completedHabits = habits.reduce((s, h) => s + h.completed, 0);
  return {
    period: { from, to },
    finance, previous_finance: previous,
    debts, total_debt: debts.reduce((s, d) => s + d.remaining, 0),
    goals,
    habits, habits_rate: plannedHabits ? Math.round((completedHabits / plannedHabits) * 100) : null,
    open_tasks: input.openTasks.length,
    english: { words: input.words, lessons: input.lessons },
    alerts,
  };
}
