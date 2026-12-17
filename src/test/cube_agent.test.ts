import { describe, expect, it } from "vitest";
import { addDays, calendar, endOfMonth, isHabitScheduledOn, localParts, localTimeToUtc } from "../../supabase/functions/cube_agent/lib/dates";
import { dailyNeeded, debtRemaining, percentChange, summarize } from "../../supabase/functions/cube_agent/lib/finance";
import { isSensitiveMemory, needsConfirmation } from "../../supabase/functions/cube_agent/lib/policy";
import { budgetExceeded, checkLimits, DEFAULT_LIMITS, estimateCostUsd } from "../../supabase/functions/cube_agent/lib/limits";
import { buildOverview } from "../../supabase/functions/cube_agent/lib/overview";

describe("cube agent money", () => {
  it("adds one income and three expenses from one message exactly", () => {
    const s = summarize([
      { type: "income", category: "salary", amount: 15000, currency: "₽" },
      { type: "expense", category: "food", amount: 2500, currency: "₽" },
      { type: "expense", category: "transport", amount: 800, currency: "₽" },
      { type: "expense", category: "shopping", amount: 1200, currency: "₽" },
    ]);
    expect(s["₽"].income).toBe(15000);
    expect(s["₽"].expense).toBe(4500);
    expect(s["₽"].net).toBe(10500);
  });
  it("keeps currencies apart and amounts whole", () => {
    const s = summarize([
      { type: "expense", category: "food", amount: "10.4", currency: "$" },
      { type: "expense", category: "food", amount: 100, currency: "€" },
    ]);
    expect(s["$"].expense).toBe(10);
    expect(s["€"].expense).toBe(100);
  });
  it("computes remaining debt and the daily amount to close it in time", () => {
    expect(debtRemaining({ total_amount: 20000, paid_amount: 5000 })).toBe(15000);
    expect(dailyNeeded(15000, 29)).toBe(518);
    expect(dailyNeeded(15000, 0)).toBeNull();
    expect(percentChange(1300, 1000)).toBe(30);
    expect(percentChange(1300, 0)).toBeNull();
  });
});

describe("cube agent dates", () => {
  it("reads the user's local date in their timezone", () => {
    const at = new Date("2026-12-17T22:30:00Z");
    expect(localParts(at, "Europe/Moscow")).toEqual({ date: "2026-12-18", time: "01:30", weekday: 5 });
    expect(localParts(at, "America/New_York").date).toBe("2026-12-17");
  });
  it("lists tomorrow and month end without arithmetic by the model", () => {
    const lines = calendar("2026-12-17", 3);
    expect(lines[0]).toBe("2026-12-17 четверг — сегодня");
    expect(lines[1]).toBe("2026-12-18 пятница — завтра");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(endOfMonth("2027-02-10")).toBe("2027-02-28");
  });
  it("converts a reminder time to UTC", () => {
    expect(localTimeToUtc("08:00", "Europe/Moscow", new Date("2026-12-17T10:00:00Z"))).toBe("05:00:00");
    expect(localTimeToUtc("01:00", "Europe/Moscow", new Date("2026-12-17T10:00:00Z"))).toBe("22:00:00");
  });
  it("follows the habit schedule types", () => {
    expect(isHabitScheduledOn({ schedule_type: "once", show_date: "2026-12-18" }, "2026-12-18")).toBe(true);
    expect(isHabitScheduledOn({ schedule_type: "once", show_date: "2026-12-18" }, "2026-12-19")).toBe(false);
    expect(isHabitScheduledOn({ schedule_type: "weekly", weekdays: [1] }, "2026-12-21")).toBe(true);
    expect(isHabitScheduledOn({ schedule_type: "weekly", weekdays: [1] }, "2026-12-22")).toBe(false);
    expect(isHabitScheduledOn({ schedule_type: "monthly", month_days: [15] }, "2027-01-15")).toBe(true);
    expect(isHabitScheduledOn({ schedule_type: "daily" }, "2026-12-22")).toBe(true);
  });
});

describe("cube agent control", () => {
  it("reads without asking, deletes only after confirmation", () => {
    expect(needsConfirmation("read", true, 1)).toBe(false);
    expect(needsConfirmation("write", true, 1)).toBe(false);
    expect(needsConfirmation("confirm", true, 1)).toBe(true);
  });
  it("asks before bulk changes and when auto-execution is off", () => {
    expect(needsConfirmation("write", true, 6)).toBe(true);
    expect(needsConfirmation("write", false, 1)).toBe(true);
  });
  it("never remembers passwords, keys or card numbers", () => {
    expect(isSensitiveMemory("мой пароль от банка qwerty")).toBe(true);
    expect(isSensitiveMemory("карта 4276 1234 5678 9012")).toBe(true);
    expect(isSensitiveMemory("api key sk-abc12345678")).toBe(true);
    expect(isSensitiveMemory("предпочитаю планировать день с утра")).toBe(false);
  });
});

describe("cube agent limits", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  const ago = (ms: number, status = "done") => ({ created_at: new Date(now.getTime() - ms).toISOString(), status });
  it("allows the 20th request in a minute and blocks the 21st until the oldest leaves the window", () => {
    const nineteen = Array.from({ length: 19 }, (_, i) => ago(1000 * (i + 1)));
    expect(checkLimits(nineteen, now, DEFAULT_LIMITS)).toBeNull();
    const hit = checkLimits([...nineteen, ago(30000)], now, DEFAULT_LIMITS);
    expect(hit).toEqual({ scope: "minute", retryAt: "2026-12-17T12:00:30.000Z" });
  });
  it("blocks the 101st request of the day and says when it frees up", () => {
    const hundred = Array.from({ length: 100 }, (_, i) => ago(3600000 + i * 600000));
    const hit = checkLimits(hundred, now, DEFAULT_LIMITS);
    expect(hit?.scope).toBe("day");
    expect(hit?.retryAt).toBe(new Date(now.getTime() - (3600000 + 99 * 600000) + 86400000).toISOString());
  });
  it("allows at most two requests at once", () => {
    expect(checkLimits([ago(5000, "running")], now, DEFAULT_LIMITS)).toBeNull();
    expect(checkLimits([ago(5000, "running"), ago(8000, "running")], now, DEFAULT_LIMITS)?.scope).toBe("concurrent");
    expect(checkLimits([ago(5000, "running"), ago(600000, "running")], now, DEFAULT_LIMITS)).toBeNull();
  });
  it("tracks spend and stops at the budget", () => {
    expect(estimateCostUsd("claude-haiku-4-5", 1_000_000, 200_000)).toBe(2);
    expect(budgetExceeded({ day: 5, month: 10 }, { daily_usd: 5, monthly_usd: 50 })).toBe("day");
    expect(budgetExceeded({ day: 1, month: 50 }, { daily_usd: 5, monthly_usd: 50 })).toBe("month");
    expect(budgetExceeded({ day: 1, month: 10 }, { daily_usd: 5, monthly_usd: 50 })).toBeNull();
  });
});

describe("cube agent overview", () => {
  it("warns about a near debt deadline, grown spending and a habit missed three days", () => {
    const o = buildOverview({
      today: "2026-12-17", from: "2026-12-11", to: "2026-12-17",
      txs: [{ type: "expense", category: "food", amount: 1300, currency: "₽" }],
      prevTxs: [{ type: "expense", category: "food", amount: 1000, currency: "₽" }],
      debts: [{ id: "d", name: "Друг", total_amount: 20000, paid_amount: 0, deadline: "2026-12-20" }],
      goals: [],
      habits: [{ id: "h", name: "Зал", schedule_type: "daily", completed_dates: ["2026-12-13"] }],
      openTasks: [], words: { total: 0, mastered: 0 }, lessons: { total: 0, completed: 0 },
    });
    const texts = o.alerts.map((a) => a.text).join(" | ");
    expect(texts).toContain("выросли на 30%");
    expect(texts).toContain("«Друг» 3 дн.");
    expect(texts).toContain("«Зал» не выполняется 3 дн.");
    expect(o.total_debt).toBe(20000);
    expect(o.habits[0].rate).toBe(14);
  });
});
