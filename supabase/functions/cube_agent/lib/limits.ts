// Request limits for Cube AI. One user message counts as one request, whatever it asks for.

export interface PlanLimits {
  per_minute: number; per_day: number; max_concurrent: number;
  max_model_calls: number; max_tool_calls: number; voice_per_day: number;
}

export const DEFAULT_LIMITS: PlanLimits = {
  per_minute: 20, per_day: 100, max_concurrent: 2, max_model_calls: 8, max_tool_calls: 24, voice_per_day: 20,
};

export type LimitScope = "minute" | "day" | "concurrent";
export interface LimitHit { scope: LimitScope; retryAt: string }

/** A request still marked running after this long is treated as abandoned. */
export const RUNNING_TTL_MS = 3 * 60 * 1000;

/**
 * `requests` are the user's requests of the last 24 hours.
 * Returns the limit that blocks a new request and when it frees up, or null.
 */
export function checkLimits(requests: { created_at: string; status: string }[], now: Date, limits: PlanLimits): LimitHit | null {
  const nowMs = now.getTime();
  const times = requests.map((r) => Date.parse(r.created_at)).filter((t) => nowMs - t < 86400000).sort((a, b) => a - b);
  const running = requests.map((r) => ({ t: Date.parse(r.created_at), status: r.status }))
    .filter((r) => r.status === "running" && nowMs - r.t < RUNNING_TTL_MS).sort((a, b) => a.t - b.t);
  if (running.length >= limits.max_concurrent) {
    return { scope: "concurrent", retryAt: new Date(running[running.length - limits.max_concurrent].t + RUNNING_TTL_MS).toISOString() };
  }
  if (times.length >= limits.per_day) {
    return { scope: "day", retryAt: new Date(times[times.length - limits.per_day] + 86400000).toISOString() };
  }
  const lastMinute = times.filter((t) => nowMs - t < 60000);
  if (lastMinute.length >= limits.per_minute) {
    return { scope: "minute", retryAt: new Date(lastMinute[lastMinute.length - limits.per_minute] + 60000).toISOString() };
  }
  return null;
}

/** USD per million tokens. Approximate list prices, used only for spend tracking. */
export const MODEL_PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-4-5": { input: 1, output: 5 },
  "claude-sonnet-4-5": { input: 3, output: 15 },
};

export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
  const price = MODEL_PRICES[model] ?? MODEL_PRICES["claude-sonnet-4-5"];
  return Math.round(((inputTokens * price.input + outputTokens * price.output) / 1_000_000) * 1e6) / 1e6;
}

/** Approximate cost of server transcription, USD per minute of audio. */
export const TRANSCRIPTION_USD_PER_MINUTE = 0.006;

export function budgetExceeded(spent: { day: number; month: number }, budget: { daily_usd: number; monthly_usd: number }): "day" | "month" | null {
  if (spent.month >= budget.monthly_usd) return "month";
  if (spent.day >= budget.daily_usd) return "day";
  return null;
}
