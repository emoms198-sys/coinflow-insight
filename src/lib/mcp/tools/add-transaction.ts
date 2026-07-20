import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, unauth } from "./_supabase";

export default defineTool({
  name: "add_transaction",
  title: "Добавить транзакцию",
  description: "Создаёт финансовую транзакцию (доход или расход) для пользователя.",
  inputSchema: {
    type: z.enum(["income", "expense"]).describe("Тип операции."),
    amount: z.number().describe("Сумма (целое, в валюте пользователя)."),
    category: z.string().describe("Категория, напр. 'food', 'salary'."),
    description: z.string().optional().describe("Комментарий."),
    currency: z.string().optional().describe("Символ валюты, напр. '$', '€', '₽'."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async ({ type, amount, category, description, currency }, ctx) => {
    if (!ctx.isAuthenticated()) return unauth();
    const supabase = supabaseForUser(ctx);
    const payload: Record<string, unknown> = {
      user_id: ctx.getUserId(),
      type,
      amount: Math.round(amount),
      category,
      description: description ?? null,
    };
    if (currency) payload.currency = currency;
    const { data, error } = await supabase.from("transactions").insert(payload).select().single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    return {
      content: [{ type: "text", text: `Создана транзакция #${data.id}` }],
      structuredContent: { transaction: data },
    };
  },
});
