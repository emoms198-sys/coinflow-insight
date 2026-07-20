import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "mark_habit_done",
  title: "Отметить привычку выполненной",
  description: "Добавляет указанную дату (или сегодня) в completed_dates привычки.",
  inputSchema: {
    habit_id: z.string().describe("UUID привычки."),
    date: z.string().optional().describe("ISO-дата (YYYY-MM-DD). По умолчанию — сегодня."),
  },
  annotations: { readOnlyHint: false, idempotentHint: true, openWorldHint: false },
  handler: async ({ habit_id, date }, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const supabase = supabaseForUser(ctx);
    const today = date ?? new Date().toISOString().slice(0, 10);
    const { data: current, error: readErr } = await supabase
      .from("habits")
      .select("completed_dates")
      .eq("id", habit_id)
      .single();
    if (readErr) return { content: [{ type: "text", text: readErr.message }], isError: true };
    const dates: string[] = Array.isArray(current?.completed_dates) ? current.completed_dates : [];
    if (dates.includes(today)) {
      return { content: [{ type: "text", text: `Уже отмечено на ${today}` }] };
    }
    const next = [...dates, today];
    const { error: upErr } = await supabase.from("habits").update({ completed_dates: next }).eq("id", habit_id);
    if (upErr) return { content: [{ type: "text", text: upErr.message }], isError: true };
    return {
      content: [{ type: "text", text: `Привычка отмечена на ${today}` }],
      structuredContent: { habit_id, date: today, completed_dates: next },
    };
  },
});
