import { defineTool } from "@lovable.dev/mcp-js";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "list_habits",
  title: "Список привычек",
  description: "Возвращает все привычки пользователя с расписанием и историей выполнения.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const { data, error } = await supabaseForUser(ctx)
      .from("habits")
      .select("id,name,category,schedule_type,schedule_days,schedule_dates,completed_dates,reminder_time_utc,telegram_notifications_enabled,created_at")
      .order("created_at", { ascending: false });
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { habits: data ?? [] },
    };
  },
});
