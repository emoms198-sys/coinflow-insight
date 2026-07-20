import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "list_transactions",
  title: "Список транзакций",
  description: "Возвращает последние финансовые транзакции пользователя (доходы и расходы).",
  inputSchema: {
    limit: z.number().int().optional().describe("Сколько последних транзакций вернуть (1-200). По умолчанию 30."),
    type: z.enum(["income", "expense"]).optional().describe("Опциональный фильтр по типу."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit, type }, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const n = Math.min(Math.max(limit ?? 30, 1), 200);
    let q = supabaseForUser(ctx)
      .from("transactions")
      .select("id,type,category,amount,description,created_at")
      .order("created_at", { ascending: false })
      .limit(n);
    if (type) q = q.eq("type", type);
    const { data, error } = await q;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { transactions: data ?? [] },
    };
  },
});
