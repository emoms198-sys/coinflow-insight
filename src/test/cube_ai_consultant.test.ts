import { describe, expect, it } from "vitest";
import { CUBE_TOPICS, selectKnowledge, wantsPersonalContext } from "../../supabase/functions/ai_chat/knowledge";
import { allowsFallback, budgetExceeded, classifyProviderError, DEFAULT_LIMITS, errorMessage, estimateCostUsd, isRetryable, limitMessage, MAX_ATTEMPTS, retryDelayMs } from "../../supabase/functions/ai_chat/safety";
import { formatSnapshot, habitStats, type Snapshot } from "../../supabase/functions/ai_chat/context";

describe("economical Cube consultant", () => {
  it("keeps the requested account limits", () => {
    expect(DEFAULT_LIMITS).toEqual({ per_minute: 20, per_day: 100, max_concurrent: 2 });
  });
  it("selects exact debt instructions without unrelated language lessons", () => {
    const text = selectKnowledge("Как добавить долг?");
    expect(text).toContain("Срок погашения");
    expect(text).not.toContain("25 вопросов");
  });
  it("retrieves English instructions for English questions", () => {
    expect(selectKnowledge("How do I study English?")).toContain("25 вопросов");
  });
  it("uses the previous topic for a short follow-up", () => {
    expect(selectKnowledge("А как настроить?", "Как создать привычку?")).toContain("Ежемесячно");
  });
  it("caps detailed topics to four", () => {
    const text = selectKnowledge("финансы долг цель привычка английский дневник mind map чат настройки экспорт достижения");
    expect(CUBE_TOPICS.filter((topic) => text.includes(topic.text))).toHaveLength(4);
  });
  it("help needs no personal data", () => {
    expect(wantsPersonalContext("Как добавить мой долг?")).toBe(false);
    expect(wantsPersonalContext("Как настроить мои привычки?")).toBe(false);
    expect(wantsPersonalContext("Проанализируй мои финансы")).toBe(true);
    expect(wantsPersonalContext("Проанализируй мою финансовую ситуацию")).toBe(true);
    expect(wantsPersonalContext("Analyze my finances")).toBe(true);
    expect(wantsPersonalContext("Analyse my finances")).toBe(true);
  });
  it("keeps budget protection and spend estimates", () => {
    expect(budgetExceeded({ day: 5, month: 6 }, { daily_usd: 5, monthly_usd: 50 })).toBe("day");
    expect(budgetExceeded({ day: 1, month: 50 }, { daily_usd: 5, monthly_usd: 50 })).toBe("month");
    expect(estimateCostUsd("claude-haiku-4-5", 1000, 100)).toBe(0.0015);
    expect(limitMessage("minute", "2026-12-17T15:00:00Z")).toContain("UTC");
  });
  it("loads personal data for the quick commands and own-data questions", () => {
    expect(wantsPersonalContext("Дай отчёт")).toBe(true);
    expect(wantsPersonalContext("Проанализируй мои привычки и дай рекомендации")).toBe(true);
    expect(wantsPersonalContext("Как у меня дела с английским и что учить дальше?")).toBe(true);
    expect(wantsPersonalContext("Сколько я потратил в этом месяце?")).toBe(true);
    expect(wantsPersonalContext("Какие разделы и возможности есть в Cube?")).toBe(false);
    expect(wantsPersonalContext("Напиши стихотворение про осень")).toBe(false);
  });
  it("retries only temporary failures, at most three attempts", () => {
    expect(MAX_ATTEMPTS).toBe(3);
    expect(isRetryable(classifyProviderError(529))).toBe(true);
    expect(isRetryable(classifyProviderError(429))).toBe(true);
    expect(isRetryable(classifyProviderError(500))).toBe(true);
    expect(isRetryable(classifyProviderError(401))).toBe(false);
    expect(isRetryable(classifyProviderError(400, "invalid_request_error", "Your credit balance is too low"))).toBe(false);
    expect(retryDelayMs(1)).toBe(1000);
    expect(retryDelayMs(2)).toBe(3000);
    expect(retryDelayMs(1, 120)).toBe(8000);
  });
  it("a retired model falls back instead of failing the report", () => {
    expect(classifyProviderError(404, "not_found_error")).toBe("provider_model");
    expect(allowsFallback("provider_model")).toBe(true);
    expect(allowsFallback("provider_auth")).toBe(false);
    expect(allowsFallback("provider_billing")).toBe(false);
  });
  it("explains each failure instead of a generic message", () => {
    expect(errorMessage("provider_billing")).toContain("закончились средства");
    expect(errorMessage("provider_auth")).toContain("ключ");
    expect(errorMessage("provider_timeout")).toContain("слишком долго");
    expect(errorMessage("context")).toContain("данные");
    expect(classifyProviderError(400, "invalid_request_error", "prompt is too long")).toBe("context_too_large");
  });
  it("counts habit completion against the schedule", () => {
    const st = habitStats({ schedule_type: "weekly", weekdays: [1], created_at: "2026-01-01T00:00:00Z", completed_dates: ["2026-12-14", "2026-12-07"] }, "2026-12-17");
    expect(st.plan30).toBe(4);
    expect(st.done30).toBe(2);
    expect(st.rate).toBe(50);
    expect(st.streak).toBe(2);
    expect(st.plannedToday).toBe(false);
  });
  it("reports real numbers per currency and says when a section is empty", () => {
    const snapshot: Snapshot = {
      userId: "u1", timezone: "Europe/Moscow", startedAt: "2026-12-01T00:00:00Z", txTruncated: false,
      transactions: [
        { type: "income", category: "Зарплата", amount: 50000, currency: "₽", created_at: "2026-12-10T09:00:00Z" },
        { type: "expense", category: "Еда", amount: 1250.4, currency: "₽", created_at: "2026-12-11T09:00:00Z" },
        { type: "expense", category: "Софт", amount: 20, currency: "$", created_at: "2026-12-12T09:00:00Z" },
      ],
      debts: [{ name: "Кредит", total_amount: 10000, amount: 10000, paid_amount: 4000, deadline: "2027-01-31", daily_payment: 133 }],
      goals: [], sharedDebts: [], habits: [], words: [], lessons: [], diaryRecent: [],
      diaryCounts: { notes: 0, tasksOpen: 2, tasksDone: 5 }, mapNodes: [{ id: "a", parent_id: null, title: "Бизнес", is_root: true }, { id: "b", parent_id: "a", title: "Продажи", is_root: false }],
    };
    const text = formatSnapshot(snapshot, new Date("2026-12-17T12:00:00Z"));
    expect(text).toContain("₽: доходы 50000, расходы 1250, остаток 48750, операций 2");
    expect(text).toContain("$: доходы 0, расходы 20");
    expect(text).toContain("Кредит: остаток 6000 из 10000");
    expect(text).toContain("целей в работе нет");
    expect(text).toContain("привычек нет");
    expect(text).toContain("Бизнес: веток первого уровня 1, узлов 2");
    expect(text).toContain("задач открыто 2, выполнено 5");
  });
});
