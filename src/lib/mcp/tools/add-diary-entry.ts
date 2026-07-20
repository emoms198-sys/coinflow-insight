import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "add_diary_entry",
  title: "Добавить запись в дневник",
  description: "Создаёт запись в дневнике: заметку или задачу.",
  inputSchema: {
    content: z.string().describe("Текст записи."),
    entry_type: z.enum(["note", "task"]).optional().describe("Тип: заметка или задача. По умолчанию 'note'."),
    mood: z.string().optional().describe("Настроение (эмодзи или слово)."),
  },
  annotations: { readOnlyHint: false, openWorldHint: false },
  handler: async ({ content, entry_type, mood }, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const { data, error } = await supabaseForUser(ctx)
      .from("diary_entries")
      .insert({
        user_id: ctx.getUserId(),
        content,
        entry_type: entry_type ?? "note",
        mood: mood ?? null,
      })
      .select()
      .single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Запись #${data.id} создана` }],
      structuredContent: { entry: data },
    };
  },
});
