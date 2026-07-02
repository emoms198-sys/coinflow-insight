import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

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

// Notifications-only webhook. Handles account linking via /start [code] and
// replies to every other message that the bot is a one-way notification channel.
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

  await supabase.from("telegram_updates").upsert({
    update_id: update.update_id,
    chat_id: message.chat.id,
    raw: update,
  }, { onConflict: "update_id" });

  const text: string = (message.text ?? "").trim();
  const chatId: number = message.chat.id;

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
      await sendMessage(chatId, "✅ <b>Telegram подключён.</b>\n\nТеперь вы будете получать уведомления Cube: напоминания о привычках, задачах, целях, долгах и других событиях.");
      return new Response(JSON.stringify({ ok: true }));
    }

    const { data: existing } = await supabase
      .from("user_settings").select("user_id")
      .eq("telegram_id", chatId).eq("telegram_connected", true).maybeSingle();
    if (existing?.user_id) {
      await sendMessage(chatId, "👋 Аккаунт уже привязан. Этот бот присылает только уведомления Cube.");
    } else {
      await sendMessage(chatId, "👋 Это <b>Cube</b>. Чтобы получать уведомления, откройте приложение → Настройки → Telegram → «Подключить Telegram».");
    }
    return new Response(JSON.stringify({ ok: true }));
  }

  // Any other message: this bot is notifications-only.
  if (text) {
    await sendMessage(chatId, "ℹ️ Этот бот присылает только уведомления Cube. Создавать и изменять записи можно в самом приложении.");
  }

  return new Response(JSON.stringify({ ok: true }));
});
