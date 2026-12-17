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

/** Stable failure codes: logged and shown to the user instead of a generic "try later". No provider bodies are stored. */
export function classifyProviderError(status: number, type = "", message = ""): string {
  const text = `${type} ${message}`.toLowerCase();
  if (status === 401 || status === 403) return "provider_auth";
  if (status === 404) return "provider_model";
  if (status === 413 || (status === 400 && /too long|too large|context window|maximum.*tokens/.test(text))) return "context_too_large";
  if (status === 400 && /credit balance|billing/.test(text)) return "provider_billing";
  if (status === 429) return "provider_rate";
  if (status === 529 || /overloaded/.test(text)) return "provider_overloaded";
  if (status >= 500) return "provider_unavailable";
  return "provider_bad_request";
}
/** Temporary failures worth repeating on the same model; permanent ones (key, balance, model, request) are never retried. */
export const isRetryable = (code: string) => ["provider_rate", "provider_overloaded", "provider_unavailable", "provider_network"].includes(code);
/** A deep analysis may fall back to the lighter model when the stronger one is missing or struggling. */
export const allowsFallback = (code: string) => isRetryable(code) || code === "provider_model" || code === "provider_timeout";
export const MAX_ATTEMPTS = 3;
export const retryDelayMs = (attempt: number, retryAfterSeconds?: number) =>
  Math.min(8000, retryAfterSeconds && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : 1000 * 3 ** (attempt - 1));

const ERRORS: Record<string, string> = {
  provider_auth: "AI-сервис отклонил ключ доступа приложения. Это настройка на стороне Cube: сообщи владельцу приложения, повтор запроса не поможет.",
  provider_billing: "На счёте AI-сервиса закончились средства. Ассистент заработает после пополнения баланса владельцем приложения.",
  provider_model: "AI-модель, которую использует ассистент, больше недоступна. Сообщи владельцу приложения — модель нужно обновить.",
  provider_not_configured: "Ключ AI-сервиса не настроен в приложении. Сообщи владельцу Cube.",
  provider_rate: "AI-сервис временно ограничил число запросов. Я повторил попытку несколько раз — попробуй ещё раз через минуту.",
  provider_overloaded: "AI-сервис сейчас перегружен и не ответил после нескольких попыток. Попробуй через пару минут.",
  provider_unavailable: "AI-сервис временно недоступен и не ответил после нескольких попыток. Попробуй через пару минут.",
  provider_timeout: "AI-сервис отвечал слишком долго, и запрос остановлен. Попробуй ещё раз или сформулируй вопрос короче.",
  provider_network: "Не удалось связаться с AI-сервисом после нескольких попыток. Попробуй ещё раз через минуту.",
  provider_bad_request: "AI-сервис не принял запрос. Попробуй переформулировать сообщение.",
  context_too_large: "Запрос получился слишком большим для модели. Задай вопрос короче или по одному разделу.",
  context: "Не удалось загрузить твои данные из Cube для анализа. Попробуй ещё раз.",
  history: "Не удалось прочитать историю переписки. Попробуй ещё раз.",
  save: "Ответ получен, но не сохранился в истории. Попробуй ещё раз.",
  empty_reply: "AI-сервис вернул пустой ответ. Попробуй переформулировать вопрос.",
};
export function errorMessage(code: string): string {
  return `${ERRORS[code] ?? "Внутренняя ошибка Cube при обработке запроса. Попробуй ещё раз."} Записи в разделах Cube не изменены. Код: ${code}.`;
}
