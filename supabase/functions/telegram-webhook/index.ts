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

async function tg(method: string, body: unknown) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY")!;
  try {
    const r = await fetch(`${GATEWAY_URL}/${method}`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "X-Connection-Api-Key": TELEGRAM_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok) console.error("tg fail", method, r.status, await r.text());
  } catch (e) {
    console.error("tg error", method, e);
  }
}

async function sendMessage(chatId: number, text: string) {
  await tg("sendMessage", { chat_id: chatId, text, parse_mode: "HTML" });
}

// deno-lint-ignore no-explicit-any
const runtime: any = (globalThis as any).EdgeRuntime;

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

  // Handle inline "✅ Выполнено" callback from habit reminders
  if (update.callback_query) {
    const cq = update.callback_query;
    const chatId: number = cq.message?.chat?.id;
    const data: string = cq.data ?? "";
    if (data.startsWith("habit_done:")) {
      const habitId = data.split(":")[1];
      const { data: userRow } = await supabase
        .from("user_settings").select("user_id,timezone")
        .eq("telegram_id", chatId).eq("telegram_connected", true).maybeSingle();
      if (userRow?.user_id) {
        const { data: habit } = await supabase
          .from("habits").select("id,user_id,name,completed_dates")
          .eq("id", habitId).eq("user_id", userRow.user_id).maybeSingle();
        if (habit) {
          const tz = userRow.timezone || "UTC";
          const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
          const dates: string[] = Array.isArray(habit.completed_dates) ? habit.completed_dates as string[] : [];
          if (!dates.includes(today)) dates.push(today);
          await supabase.from("habits")
            .update({ completed_dates: dates, completed: true })
            .eq("id", habit.id);
          await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "✅ Отмечено", show_alert: false });
          await tg("editMessageText", {
            chat_id: chatId,
            message_id: cq.message.message_id,
            text: `✅ <b>«${habit.name}»</b> — выполнено!`,
            parse_mode: "HTML",
          });
          return new Response(JSON.stringify({ ok: true }));
        }
      }
      await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Не удалось отметить", show_alert: true });
      return new Response(JSON.stringify({ ok: true }));
    }

    // Partial payment confirm/reject by creditor
    if (data.startsWith("pay_confirm:") || data.startsWith("pay_reject:")) {
      const [action, paymentId] = data.split(":");
      const { data: userRow } = await supabase
        .from("user_settings").select("user_id")
        .eq("telegram_id", chatId).eq("telegram_connected", true).maybeSingle();
      if (!userRow?.user_id) {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Аккаунт не привязан", show_alert: true });
        return new Response(JSON.stringify({ ok: true }));
      }
      const { data: payment } = await supabase
        .from("debt_payments").select("*, shared_debts!inner(*)").eq("id", paymentId).maybeSingle();
      if (!payment || payment.shared_debts.creditor_user_id !== userRow.user_id) {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Нет прав", show_alert: true });
        return new Response(JSON.stringify({ ok: true }));
      }
      if (payment.status !== "pending") {
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Уже обработано", show_alert: false });
        await tg("editMessageReplyMarkup", { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
        return new Response(JSON.stringify({ ok: true }));
      }
      const debt = payment.shared_debts;
      const fmt = (n: number) => `${Math.round(Number(n)).toLocaleString("ru-RU")} ₽`;

      const { data: debtorSettings } = debt.debtor_user_id
        ? await supabase.from("user_settings").select("telegram_id").eq("user_id", debt.debtor_user_id).maybeSingle()
        : { data: null };

      if (action === "pay_confirm") {
        const newPaid = Number(debt.paid_amount || 0) + Number(payment.amount);
        const clampedPaid = Math.min(newPaid, Number(debt.amount));
        const fullyPaid = clampedPaid >= Number(debt.amount);
        await supabase.from("debt_payments").update({
          status: "confirmed", confirmed_at: new Date().toISOString(),
        }).eq("id", paymentId);
        await supabase.from("shared_debts").update({
          paid_amount: clampedPaid,
          ...(fullyPaid ? { status: "pending_confirmation" } : {}),
        }).eq("id", debt.id);

        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "✅ Подтверждено" });
        await tg("editMessageText", {
          chat_id: chatId, message_id: cq.message.message_id,
          text: `✅ Подтверждено получение <b>${fmt(payment.amount)}</b> по долгу «${debt.description}».\nОсталось: <b>${fmt(Math.max(0, Number(debt.amount) - clampedPaid))}</b>`,
          parse_mode: "HTML",
        });
        if (debtorSettings?.telegram_id) {
          const remaining = Math.max(0, Number(debt.amount) - clampedPaid);
          await tg("sendMessage", {
            chat_id: Number(debtorSettings.telegram_id),
            text: `✅ Кредитор подтвердил получение <b>${fmt(payment.amount)}</b> по долгу «${debt.description}».\nОсталось: <b>${fmt(remaining)}</b>${fullyPaid ? "\n\n🎉 Долг полностью погашен!" : ""}`,
            parse_mode: "HTML",
          });
        }
      } else {
        await supabase.from("debt_payments").update({
          status: "rejected", confirmed_at: new Date().toISOString(),
        }).eq("id", paymentId);
        await tg("answerCallbackQuery", { callback_query_id: cq.id, text: "Отклонено" });
        await tg("editMessageText", {
          chat_id: chatId, message_id: cq.message.message_id,
          text: `❌ Отклонена выплата <b>${fmt(payment.amount)}</b> по долгу «${debt.description}».`,
          parse_mode: "HTML",
        });
        if (debtorSettings?.telegram_id) {
          await tg("sendMessage", {
            chat_id: Number(debtorSettings.telegram_id),
            text: `❌ Кредитор не подтвердил выплату <b>${fmt(payment.amount)}</b> по долгу «${debt.description}». Свяжитесь с ним.`,
            parse_mode: "HTML",
          });
        }
      }
      return new Response(JSON.stringify({ ok: true }));
    }

    return new Response(JSON.stringify({ ok: true }));
  }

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
    const payload = text.match(/^\/start(?:@\w+)?(?:\s+(.+))?$/)?.[1]?.trim() ?? "";
    console.log("telegram /start text:", text);
    console.log("telegram /start extracted user_id:", payload || null);

    if (payload) {
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      let userId = uuidRe.test(payload) ? payload : null;

      if (!userId) {
        // Legacy format: /start <random link code>
        const { data: row } = await supabase
          .from("user_settings").select("user_id")
          .eq("telegram_link_code", payload).maybeSingle();
        if (row?.user_id) userId = row.user_id;
      }

      if (!userId) {
        await sendMessage(chatId, "❌ Ссылка недействительна. Откройте приложение → Настройки → Telegram → «Подключить Telegram» и нажмите заново.");
        return new Response(JSON.stringify({ ok: true }));
      }

      const { data: updatedProfile, error: profileError } = await supabase
        .from("profiles")
        .update({ telegram_chat_id: chatId })
        .eq("id", userId)
        .select("id")
        .maybeSingle();

      if (profileError || !updatedProfile?.id) {
        console.error("telegram profile update failed", { userId, error: profileError?.message ?? "profile_not_found" });
        await sendMessage(chatId, "❌ Не удалось подключить Telegram. Вернитесь в Cube и нажмите «Подключить Telegram» ещё раз.");
        return new Response(JSON.stringify({ ok: true }));
      }

      await supabase.from("user_settings").upsert({
        user_id: userId,
        telegram_id: chatId,
        telegram_connected: true,
        telegram_link_code: null,
      }, { onConflict: "user_id" });

      await sendMessage(chatId, "✅ <b>Telegram подключён к твоему аккаунту Cube!</b>\n\nТеперь будешь получать напоминания о привычках вовремя.");

      // Optional follow-up confirmation ~10s later
      const testPromise = (async () => {
        await new Promise((r) => setTimeout(r, 10000));
        await sendMessage(chatId, "✅ Всё работает! Cube на связи.");
      })();
      if (runtime?.waitUntil) runtime.waitUntil(testPromise); else await testPromise;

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

  if (text) {
    await sendMessage(chatId, "ℹ️ Этот бот присылает только уведомления Cube. Создавать и изменять записи можно в самом приложении.");
  }

  return new Response(JSON.stringify({ ok: true }));
});
