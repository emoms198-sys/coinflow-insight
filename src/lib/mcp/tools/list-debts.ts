import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "list_debts",
  title: "Список долгов",
  description: "Возвращает все долги пользователя с текущим прогрессом.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const { data, error } = await supabaseForUser(ctx)
      .from("debts")
      .select("id,name,amount,total_amount,paid_amount,daily_payment,deadline,interest_rate,created_at")
      .order("created_at", { ascending: false });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { debts: data ?? [] },
    };
  },
});
