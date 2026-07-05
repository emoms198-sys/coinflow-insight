import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { buildUserContext, contextToPromptBlock, callClaude, makeAdminClient } from "../_shared/cube_context.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const BASE_SYSTEM =
  "Ты Cube AI — персональный ассистент приложения Cube. Ты видишь ВСЕ данные пользователя " +
  "(долги, привычки, транзакции, английский, дневник) через блок КОНТЕКСТ и опираешься именно на них. " +
  "Отвечай ТОЛЬКО на русском, обращайся на «ты», кратко и по делу. Используй markdown. " +
  "Не выдумывай данных. Если пользователь просит отчёт/анализ — сделай его по контексту, с конкретными цифрами и рекомендацией.";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const { user_id, message } = await req.json();
    if (!user_id || !message) {
      return new Response(JSON.stringify({ error: "Missing user_id or message" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = makeAdminClient();

    const [ctx, historyR] = await Promise.all([
      buildUserContext(supabase, user_id),
      supabase.from("chat_messages").select("role,content").eq("user_id", user_id)
        .order("created_at", { ascending: false }).limit(10),
    ]);

    const history = (historyR.data || []).reverse().map((m: any) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content as string,
    }));

    // Determine if user is asking for deep report
    const lower = String(message).toLowerCase();
    const deep = /отч[её]т|проанализируй|анализ|полный разбор/.test(lower);
    const model = deep ? "claude-sonnet-4-5" : "claude-haiku-4-5";

    const systemFull = `${BASE_SYSTEM}\n\n${contextToPromptBlock(ctx)}`;

    let reply = "";
    try {
      reply = await callClaude({
        model,
        system: systemFull,
        messages: [...history, { role: "user", content: message }],
        maxTokens: deep ? 1600 : 700,
      });
    } catch (e: any) {
      if (deep) {
        reply = await callClaude({
          model: "claude-haiku-4-5",
          system: systemFull,
          messages: [...history, { role: "user", content: message }],
          maxTokens: 900,
        });
      } else {
        throw e;
      }
    }

    await supabase.from("chat_messages").insert([
      { user_id, role: "user", content: message },
      { user_id, role: "assistant", content: reply },
    ]);

    return new Response(JSON.stringify({ reply, model }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("ai_chat error:", error);
    const msg = error instanceof Error ? error.message : "Unknown error";
    const status = /401/.test(msg) ? 401 : /402/.test(msg) ? 402 : /429/.test(msg) ? 429 : 500;
    return new Response(JSON.stringify({ error: msg }), {
      status, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
