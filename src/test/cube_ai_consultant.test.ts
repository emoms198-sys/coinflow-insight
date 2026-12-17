import { describe, expect, it } from "vitest";
import { CUBE_TOPICS, selectKnowledge, wantsPersonalContext } from "../../supabase/functions/ai_chat/knowledge";
import { budgetExceeded, DEFAULT_LIMITS, estimateCostUsd, limitMessage } from "../../supabase/functions/ai_chat/safety";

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
});
