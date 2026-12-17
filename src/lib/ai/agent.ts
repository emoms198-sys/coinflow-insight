// Client for the Cube AI agent function: chat with live progress, confirmations, undo, hints and usage.
import { supabase } from "@/integrations/supabase/client";

export type AgentScreen = "dashboard" | "habits" | "diary" | "english" | "chats" | "ai_chat";

export interface AgentCard { kind: string; screen: AgentScreen; title: string; subtitle?: string; items?: string[] }
export interface AgentAction {
  id: string; tool: string; status: "done" | "failed" | "pending" | "running" | "rejected" | "undone";
  summary: string; card: AgentCard | null; risk: string; error: string | null; undoable: boolean; created_at: string;
}
export interface AgentStep { label: string; state: "active" | "done" | "error" }
export interface VoiceMeta { path: string; duration: number; method: "browser" | "server" | "manual" }
export interface AiMessageMeta { voice?: VoiceMeta; actions?: string[]; steps?: AgentStep[]; kind?: string }
export interface AiMessage { id: string; role: "user" | "assistant"; content: string; created_at: string; meta?: AiMessageMeta | null }
export type ClientDirective =
  | { type: "open_screen"; screen: AgentScreen }
  | { type: "set_theme" | "set_language" | "set_currency"; value: string };
export interface AgentFinal { reply: string; messages: AiMessage[]; actions: AgentAction[]; client: ClientDirective[]; steps: AgentStep[]; replay?: boolean }
export interface AgentAlert { level: "info" | "warn" | "bad"; text: string; screen: AgentScreen }

export class AgentError extends Error {
  constructor(public status: number, public code: string, message: string, public retryAt?: string) { super(message); }
}

const NAVIGATE_EVENT = "cube-navigate";
export const openCubeScreen = (screen: AgentScreen) => window.dispatchEvent(new CustomEvent(NAVIGATE_EVENT, { detail: screen }));
export const CUBE_NAVIGATE_EVENT = NAVIGATE_EVENT;

function stored(key: string): string | undefined {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : undefined; } catch { return undefined; }
}

export function clientInfo() {
  let tz: string | undefined;
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { tz = undefined; }
  return { tz, currency: stored("fin_currency"), language: stored("fin_language") };
}

async function post(body: Record<string, unknown>): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new AgentError(401, "unauthorized", "Сессия истекла. Войди в аккаунт заново.");
  return fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cube_agent`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function failure(response: Response): Promise<AgentError> {
  let payload: any = {};
  try { payload = await response.json(); } catch { /* not JSON */ }
  return new AgentError(response.status, payload.error ?? "error", payload.message ?? "Ассистент сейчас недоступен. Попробуй позже.", payload.retry_at);
}

async function postJson<T>(body: Record<string, unknown>): Promise<T> {
  const response = await post(body);
  if (!response.ok) throw await failure(response);
  return response.json() as Promise<T>;
}

/** Sends one user message. `requestId` makes a resend safe: the same id is never executed twice. */
export async function sendChat(input: { requestId: string; message: string; voice?: VoiceMeta; onSteps?: (steps: AgentStep[]) => void }): Promise<AgentFinal> {
  const response = await post({ op: "chat", request_id: input.requestId, message: input.message, voice: input.voice, client: clientInfo() });
  if (!response.ok) throw await failure(response);
  if (!(response.headers.get("Content-Type") ?? "").includes("ndjson")) return response.json() as Promise<AgentFinal>;
  const reader = response.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let final: AgentFinal | null = null;
  const handle = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line);
    if (event.type === "steps") input.onSteps?.(event.steps);
    else if (event.type === "final") final = event as AgentFinal;
    else if (event.type === "error") throw new AgentError(event.status ?? 500, "agent_error", event.message);
  };
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.forEach(handle);
  }
  handle(buffer);
  if (!final) throw new AgentError(0, "interrupted", "Связь прервалась до получения ответа.");
  return final;
}

export const confirmAction = (actionId: string, approve: boolean) =>
  postJson<{ action: AgentAction; client?: ClientDirective[] }>({ op: "confirm", action_id: actionId, approve, client: clientInfo() });
export const undoAction = (actionId: string) => postJson<{ action: AgentAction }>({ op: "undo", action_id: actionId, client: clientInfo() });
export const fetchHints = () => postJson<{ enabled: boolean; alerts: AgentAlert[]; today?: { habits_left: number; open_tasks: number } }>({ op: "hints", client: clientInfo() });
export const transcribeOnServer = (path: string, duration: number, language: "ru" | "en") => postJson<{ text: string }>({ op: "transcribe", path, duration, language });

export interface UsageRow { period: "day" | "month"; requests: number; model_calls: number; input_tokens: number; output_tokens: number; cost_usd: number }
export interface AgentStatus {
  plan: string;
  limits: { per_minute: number; per_day: number; max_concurrent: number; max_model_calls: number; max_tool_calls: number; voice_per_day: number };
  requests_last_24h: number; usage: UsageRow[]; is_admin: boolean; all_usage?: UsageRow[]; budget?: { daily_usd: number; monthly_usd: number } | null;
}
export const fetchStatus = () => postJson<AgentStatus>({ op: "status" });

export async function loadActions(ids: string[]): Promise<AgentAction[]> {
  if (!ids.length) return [];
  const { data } = await supabase.from("ai_actions").select("id,tool,status,summary,card,risk,error,undo,created_at").in("id", ids);
  return (data ?? []).map((row: any) => ({
    id: row.id, tool: row.tool, status: row.status, summary: row.summary, card: row.card, risk: row.risk, error: row.error,
    undoable: row.status === "done" && Array.isArray(row.undo) && row.undo.length > 0, created_at: row.created_at,
  }));
}

/** When the limit frees up, in the user's own clock. */
export function formatRetry(retryAt: string | undefined, now = new Date()): string {
  if (!retryAt) return "";
  const at = new Date(retryAt);
  const time = at.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return at.toDateString() === now.toDateString() ? `сегодня в ${time}` : `${at.toLocaleDateString()} в ${time}`;
}
