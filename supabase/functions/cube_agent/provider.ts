// Model provider layer. Cube tools, memory and UI talk only to this interface,
// so another model can replace or join Claude by adding one more provider here.

export interface ToolSpec { name: string; description: string; input_schema: Record<string, unknown> }
export interface ToolCall { id: string; name: string; input: unknown }
export interface ToolOutcome { id: string; content: string; isError: boolean }

export type AgentMessage =
  | { role: "user"; text: string }
  | { role: "assistant"; text: string; toolCalls?: ToolCall[] }
  | { role: "tool"; results: ToolOutcome[] };

export interface ModelTurn {
  text: string; toolCalls: ToolCall[]; model: string;
  /** All input tokens, cached or not. */
  inputTokens: number; outputTokens: number;
  /** Input tokens weighted by their price: cache reads cost a tenth, cache writes a quarter more. */
  billedInputTokens: number;
}

export interface ModelProvider {
  name: string;
  complete(req: { system: string; context: string; messages: AgentMessage[]; tools: ToolSpec[]; maxTokens: number; deep: boolean }): Promise<ModelTurn>;
}

export class ProviderError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

function toAnthropic(messages: AgentMessage[]) {
  return messages.map((m) => {
    if (m.role === "user") return { role: "user", content: m.text };
    if (m.role === "tool") return { role: "user", content: m.results.map((r) => ({ type: "tool_result", tool_use_id: r.id, content: r.content, is_error: r.isError })) };
    const content: unknown[] = [];
    if (m.text) content.push({ type: "text", text: m.text });
    for (const call of m.toolCalls ?? []) content.push({ type: "tool_use", id: call.id, name: call.name, input: call.input });
    return { role: "assistant", content };
  });
}

async function callAnthropic(model: string, req: Parameters<ModelProvider["complete"]>[0]): Promise<ModelTurn> {
  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) throw new ProviderError(500, "ANTHROPIC_API_KEY не настроен");
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "Content-Type": "application/json" },
    // A hung model call must end before the request is treated as abandoned (3 minutes).
    signal: AbortSignal.timeout(100_000),
    // The fixed instructions and tool list are cached by Anthropic, so repeat requests pay a tenth for them.
    body: JSON.stringify({
      model, max_tokens: req.maxTokens, temperature: 0.3,
      system: [{ type: "text", text: req.system, cache_control: { type: "ephemeral" } }, { type: "text", text: req.context }],
      tools: req.tools.map((tool, i) => (i === req.tools.length - 1 ? { ...tool, cache_control: { type: "ephemeral" } } : tool)),
      messages: toAnthropic(req.messages),
    }),
  });
  if (!response.ok) throw new ProviderError(response.status, `Anthropic ${response.status}: ${(await response.text()).slice(0, 500)}`);
  const data = await response.json();
  const blocks: any[] = Array.isArray(data?.content) ? data.content : [];
  const fresh = Number(data?.usage?.input_tokens ?? 0);
  const cacheRead = Number(data?.usage?.cache_read_input_tokens ?? 0);
  const cacheWrite = Number(data?.usage?.cache_creation_input_tokens ?? 0);
  return {
    text: blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim(),
    toolCalls: blocks.filter((b) => b.type === "tool_use").map((b) => ({ id: b.id, name: b.name, input: b.input })),
    model,
    inputTokens: fresh + cacheRead + cacheWrite, outputTokens: Number(data?.usage?.output_tokens ?? 0),
    billedInputTokens: Math.round(fresh + cacheRead * 0.1 + cacheWrite * 1.25),
  };
}

/** Claude: Haiku for everyday requests, Sonnet for deep reports with a fallback to Haiku. */
export const claudeProvider: ModelProvider = {
  name: "anthropic",
  async complete(req) {
    if (!req.deep) return callAnthropic("claude-haiku-4-5", req);
    try {
      return await callAnthropic("claude-sonnet-4-5", req);
    } catch (error) {
      if (error instanceof ProviderError && [401, 402, 429].includes(error.status)) throw error;
      return callAnthropic("claude-haiku-4-5", req);
    }
  },
};

export function getProvider(): ModelProvider {
  return claudeProvider;
}
