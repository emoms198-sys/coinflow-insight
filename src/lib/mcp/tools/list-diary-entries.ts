import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "list_diary_entries",
  title: "Список записей дневника",
  description: "Возвращает последние записи дневника пользователя.",
  inputSchema: {
    limit: z.number().int().optional().describe("Сколько записей вернуть (1-100). По умолчанию 20."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ limit }, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const n = Math.min(Math.max(limit ?? 20, 1), 100);
    const { data, error } = await supabaseForUser(ctx)
      .from("diary_entries")
      .select("id,content,entry_type,mood,completed,created_at")
      .order("created_at", { ascending: false })
      .limit(n);
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }],
      structuredContent: { entries: data ?? [] },
    };
  },
});
