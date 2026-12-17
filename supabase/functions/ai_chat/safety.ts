export const DEFAULT_LIMITS = { per_minute: 20, per_day: 100, max_concurrent: 2 };
export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number) {
  const price = model === "claude-haiku-4-5" ? { input: 1, output: 5 } : { input: 3, output: 15 };
  return Math.ceil((inputTokens * price.input + outputTokens * price.output)) / 1e6;
}
export function budgetExceeded(spent: { day: number; month: number }, budget: { daily_usd: number; monthly_usd: number }) {
  return spent.month >= budget.monthly_usd ? "month" : spent.day >= budget.daily_usd ? "day" : null;
}
export function limitMessage(scope: string, retryAt?: string) {
  const reasons: Record<string, string> = { minute: "Слишком много запросов за минуту.", day: "Достигнут суточный лимит запросов.", concurrent: "Дождись завершения текущих запросов.", budget: "Достигнут бюджет расходов на AI." };
  return `${reasons[scope] ?? "Запрос временно недоступен."}${retryAt ? ` Можно продолжить после ${new Date(retryAt).toLocaleString("ru-RU", { timeZone: "UTC" })} UTC.` : " Попробуй позже."} Остальные разделы Cube работают как обычно.`;
}
