import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const AI_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

async function deriveTelegramWebhookSecret(telegramApiKey: string): Promise<string> {
  const data = new TextEncoder().encode(`telegram-webhook:${telegramApiKey}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return btoa(String.fromCharCode(...new Uint8Array(digest)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function safeEqual(a: string | null, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function sendMessage(chatId: number, text: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY")!;
  try {
    await fetch(`${GATEWAY_URL}/sendMessage`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": TELEGRAM_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
    });
  } catch (e) {
    console.error("sendMessage failed", e);
  }
}

// ---------- AI-driven intent detection ----------

type Intent =
  | { kind: "expense" | "income"; amount: number; category: string; description: string }
  | { kind: "debt_payment"; amount: number; name?: string | null; close?: boolean }
  | { kind: "goal_contribution"; amount: number; name?: string | null; sign: "add" | "sub" }
  | { kind: "habit"; name: string; time?: string | null }
  | { kind: "task"; text: string; time?: string | null; when?: "today" | "tomorrow" | null }
  | { kind: "note"; text: string }
  | { kind: "unknown"; reason?: string };

const SYSTEM_PROMPT = `Ты — парсер намерений для приложения Cube (личные финансы, привычки, цели, задачи, дневник).
Пользователь пишет свободным текстом на русском или английском. Определи одно намерение и верни его через инструмент save_entry.

Типы (kind):
- expense: трата денег. Поля: amount(число>0), category(одно из: transport, food, shopping, bills, entertainment, health, education, other), description(короткое, до 60 симв).
- income: доход. Поля как у expense, category: salary, freelance, other.
- debt_payment: погашение долга. Поля: amount, name(имя долга или null), close(true если "закрыл полностью").
- goal_contribution: изменение накоплений цели. Поля: amount, name(или null), sign("add" пополнение / "sub" снятие).
- habit: создать привычку. Поля: name(короткое название), time("HH:MM:SS" или null).
- task: задача. Поля: text, time("HH:MM:SS" или null), when("today" / "tomorrow" / null).
- note: заметка. Поля: text.

Правила:
- Если сообщение — просто число или неоднозначно, попробуй понять контекст; при полной неясности возвращай kind:"unknown" c коротким reason.
- Не выдумывай суммы. Категорию выбирай по смыслу слов.
- Один вызов инструмента, без пояснений в тексте.`;

async function classify(text: string): Promise<Intent> {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) return { kind: "unknown", reason: "no_ai_key" };

  const tool = {
    type: "function",
    function: {
      name: "save_entry",
      description: "Сохранить распознанную запись пользователя",
      parameters: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["expense","income","debt_payment","goal_contribution","habit","task","note","unknown"] },
          amount: { type: "number" },
          category: { type: "string" },
          description: { type: "string" },
          name: { type: "string", nullable: true },
          close: { type: "boolean" },
          sign: { type: "string", enum: ["add","sub"] },
          time: { type: "string", nullable: true, description: "HH:MM:SS" },
          when: { type: "string", enum: ["today","tomorrow"], nullable: true },
          text: { type: "string" },
          reason: { type: "string" },
        },
        required: ["kind"],
        additionalProperties: false,
      },
    },
  };

  try {
    const res = await fetch(AI_URL, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
        tools: [tool],
        tool_choice: { type: "function", function: { name: "save_entry" } },
      }),
    });
    if (!res.ok) {
      console.error("AI classify failed", res.status, await res.text());
      return { kind: "unknown", reason: "ai_error" };
    }
    const data = await res.json();
    const call = data?.choices?.[0]?.message?.tool_calls?.[0];
    if (!call?.function?.arguments) return { kind: "unknown", reason: "no_tool_call" };
    const args = JSON.parse(call.function.arguments);
    return args as Intent;
  } catch (e) {
    console.error("AI classify exception", e);
    return { kind: "unknown", reason: "exception" };
  }
}

// ---------- Handlers ----------

async function handle(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  chatId: number,
  intent: Intent,
) {
  switch (intent.kind) {
    case "expense":
    case "income": {
      if (!intent.amount || intent.amount <= 0) return sendMessage(chatId, "❌ Не понял сумму.");
      const type = intent.kind;
      const category = intent.category || "other";
      const description = (intent.description || (type === "expense" ? "Расход" : "Доход")).slice(0, 120);
      const { error } = await supabase.from("transactions").insert({
        user_id: userId, type, amount: intent.amount, category, description,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      const emoji = type === "expense" ? "💸" : "💰";
      return sendMessage(chatId, `${emoji} ${intent.amount} · ${category}\n${description}`);
    }

    case "debt_payment": {
      let q = supabase.from("debts").select("id,name,paid_amount,total_amount").eq("user_id", userId);
      if (intent.name) q = q.ilike("name", `%${intent.name}%`);
      const { data } = await q.order("created_at", { ascending: false }).limit(1);
      const debt: any = data?.[0];
      if (!debt) return sendMessage(chatId, "❌ Долг не найден. Создайте его в приложении.");
      const newPaid = intent.close
        ? Number(debt.total_amount)
        : Math.min(Number(debt.total_amount), Number(debt.paid_amount) + intent.amount);
      const { error } = await supabase.from("debts").update({
        paid_amount: newPaid,
        amount: Math.max(0, Number(debt.total_amount) - newPaid),
      }).eq("id", debt.id);
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `💳 <b>${debt.name}</b>: ${newPaid} / ${debt.total_amount}`);
    }

    case "goal_contribution": {
      let q = supabase.from("goals").select("id,name,current_amount,target_amount").eq("user_id", userId);
      if (intent.name) q = q.ilike("name", `%${intent.name}%`);
      const { data } = await q.order("created_at", { ascending: false }).limit(1);
      const goal: any = data?.[0];
      if (!goal) return sendMessage(chatId, "❌ Цель не найдена. Создайте её в приложении.");
      const delta = intent.sign === "sub" ? -intent.amount : intent.amount;
      const newAmount = Math.max(0, Number(goal.current_amount) + delta);
      const { error } = await supabase.from("goals").update({
        current_amount: newAmount,
        is_completed: newAmount >= Number(goal.target_amount),
      }).eq("id", goal.id);
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `🎯 <b>${goal.name}</b>: ${newAmount} / ${goal.target_amount}`);
    }

    case "habit": {
      const name = (intent.name || "").trim();
      if (!name) return sendMessage(chatId, "❌ Не понял название привычки.");
      const { error } = await supabase.from("habits").insert({
        user_id: userId, name, time: intent.time ?? null, schedule_type: "daily",
        notification_enabled: true, telegram_notifications_enabled: !!intent.time,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `🔥 Привычка <b>${name}</b>${intent.time ? ` · ${intent.time.slice(0,5)}` : ""}`);
    }

    case "task": {
      const body = (intent.text || "").trim();
      if (!body) return sendMessage(chatId, "❌ Пустая задача.");
      const prefix = intent.when === "tomorrow" ? "[Завтра" : intent.when === "today" ? "[Сегодня" : null;
      const timeStr = intent.time ? ` ${intent.time.slice(0, 5)}` : "";
      const full = prefix ? `${prefix}${timeStr}] ${body}` : `${body}${timeStr ? ` (${timeStr.trim()})` : ""}`;
      const { error } = await supabase.from("diary_entries").insert({
        user_id: userId, content: full, entry_type: "task", completed: false,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `✅ ${full}`);
    }

    case "note": {
      const body = (intent.text || "").trim();
      if (!body) return sendMessage(chatId, "❌ Пустая заметка.");
      const { error } = await supabase.from("diary_entries").insert({
        user_id: userId, content: body, entry_type: "note", completed: false,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `📝 Сохранено`);
    }

    case "unknown":
    default:
      return sendMessage(chatId, "🤔 Не смог распознать. Попробуйте написать иначе — например, что именно нужно сохранить (трата, доход, привычка, задача, заметка).");
  }
}

// ---------- Webhook entrypoint ----------

serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });

  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!TELEGRAM_API_KEY) return new Response("Missing TELEGRAM_API_KEY", { status: 500 });

  const expected = await deriveTelegramWebhookSecret(TELEGRAM_API_KEY);
  const actual = req.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (!safeEqual(actual, expected)) return new Response("Unauthorized", { status: 401 });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const update = await req.json();
  const message = update.message ?? update.edited_message;
  if (!message?.chat?.id || typeof update.update_id !== "number") {
    return new Response(JSON.stringify({ ok: true, ignored: true }));
  }

  // Idempotency
  await supabase.from("telegram_updates").upsert({
    update_id: update.update_id,
    chat_id: message.chat.id,
    raw: update,
  }, { onConflict: "update_id" });

  const text: string = (message.text ?? "").trim();
  const chatId: number = message.chat.id;

  // /start [code] — account linking flow
  if (text.startsWith("/start")) {
    const parts = text.split(/\s+/);
    const code = parts[1]?.trim();

    if (code) {
      const { data: row } = await supabase
        .from("user_settings").select("user_id").eq("telegram_link_code", code).maybeSingle();
      if (!row) {
        await sendMessage(chatId, "❌ Код устарел или недействителен. Сгенерируйте новый в приложении: Настройки → Telegram.");
        return new Response(JSON.stringify({ ok: true }));
      }
      await supabase.from("user_settings").update({
        telegram_id: chatId, telegram_connected: true, telegram_link_code: null,
      }).eq("user_id", row.user_id);
      await sendMessage(chatId, "✅ <b>Telegram подключён.</b>\n\nПросто пишите боту что угодно — трату, доход, задачу, привычку, заметку, погашение долга или пополнение цели. Я сам всё пойму и сохраню в ваш аккаунт Cube.");
      return new Response(JSON.stringify({ ok: true }));
    }

    // /start without code — check if already linked
    const { data: existing } = await supabase
      .from("user_settings").select("user_id")
      .eq("telegram_id", chatId).eq("telegram_connected", true).maybeSingle();
    if (existing?.user_id) {
      await sendMessage(chatId, "👋 Аккаунт уже привязан. Просто напишите что нужно сохранить.");
    } else {
      await sendMessage(chatId, "👋 Это <b>Cube</b>. Чтобы привязать аккаунт, откройте приложение → Настройки → Telegram → «Подключить Telegram».");
    }
    return new Response(JSON.stringify({ ok: true }));
  }

  // Find user by chat_id
  const { data: settings } = await supabase
    .from("user_settings")
    .select("user_id")
    .eq("telegram_id", chatId)
    .eq("telegram_connected", true)
    .maybeSingle();

  if (!settings?.user_id) {
    await sendMessage(chatId, "🔒 Аккаунт не привязан. Откройте Cube → Настройки → Telegram и нажмите «Подключить Telegram».");
    return new Response(JSON.stringify({ ok: true }));
  }

  if (!text) {
    return new Response(JSON.stringify({ ok: true }));
  }

  const intent = await classify(text);
  console.log("[telegram-webhook]", JSON.stringify({ chat_id: chatId, text, intent }));
  await handle(supabase, settings.user_id as string, chatId, intent);

  return new Response(JSON.stringify({ ok: true }));
});
