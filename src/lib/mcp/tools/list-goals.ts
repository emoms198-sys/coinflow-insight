import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "list_goals",
  title: "Список целей",
  description: "Возвращает финансовые и другие цели пользователя.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const { data, error } = await supabaseForUser(ctx)
      .from("goals")
      .select("id,name,target_amount,current_amount,daily_contribution,deadline,is_completed,category,created_at")
      .order("created_at", { ascending: false });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { goals: data ?? [] },
    };
  },
});
