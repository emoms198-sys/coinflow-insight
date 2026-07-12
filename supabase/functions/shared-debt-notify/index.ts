import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";
const APP_URL = "https://cubetracer.com";

async function tg(method: string, body: unknown) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY");
  if (!LOVABLE_API_KEY || !TELEGRAM_API_KEY) return;
  await fetch(`${GATEWAY_URL}/${method}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }).catch(() => {});
}

async function sendMessage(chatId: number, text: string, reply_markup?: unknown) {
  await tg("sendMessage", {
    chat_id: chatId, text, parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(reply_markup ? { reply_markup } : {}),
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const token = authHeader.replace("Bearer ", "");
    const { data: claims } = await admin.auth.getClaims(token);
    const uid = claims?.claims?.sub;
    if (!uid) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { debtId, event, paymentId } = await req.json();
    const { data: debt } = await admin.from("shared_debts").select("*").eq("id", debtId).maybeSingle();
    if (!debt) {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: creditorSettings } = await admin.from("user_settings").select("telegram_id, telegram_connected").eq("user_id", debt.creditor_user_id).maybeSingle();
    const { data: debtorSettings } = debt.debtor_user_id
      ? await admin.from("user_settings").select("telegram_id, telegram_connected").eq("user_id", debt.debtor_user_id).maybeSingle()
      : { data: null };

    const { data: debtorUser } = debt.debtor_user_id
      ? await admin.auth.admin.getUserById(debt.debtor_user_id)
      : { data: null };
    const debtorName = debtorUser?.user?.user_metadata?.full_name || debtorUser?.user?.email?.split("@")[0] || "Должник";

    const fmt = (n: number) => `${Math.round(Number(n)).toLocaleString("ru-RU")} ₽`;

    if (event === "marked_paid" && uid === debt.debtor_user_id && creditorSettings?.telegram_id) {
      const msg = `🔔 <b>${debtorName}</b> отметил долг «${debt.description}» на сумму <b>${fmt(debt.amount)}</b> как погашенный.\n\nПодтвердите или отклоните в приложении: ${APP_URL}`;
      await sendMessage(Number(creditorSettings.telegram_id), msg);
    } else if (event === "confirmed" && uid === debt.creditor_user_id && debtorSettings?.telegram_id) {
      await sendMessage(Number(debtorSettings.telegram_id),
        `✅ Кредитор подтвердил погашение долга «${debt.description}» на сумму <b>${fmt(debt.amount)}</b>. Долг закрыт!`);
    } else if (event === "rejected" && uid === debt.creditor_user_id && debtorSettings?.telegram_id) {
      await sendMessage(Number(debtorSettings.telegram_id),
        `❌ Кредитор отклонил погашение долга «${debt.description}». Долг остаётся активным.`);
    } else if (event === "partial_payment_requested" && uid === debt.debtor_user_id && paymentId) {
      const { data: payment } = await admin.from("debt_payments").select("*").eq("id", paymentId).maybeSingle();
      if (payment && creditorSettings?.telegram_id) {
        const paidNow = Number(debt.paid_amount || 0);
        const remainingAfter = Math.max(0, Number(debt.amount) - paidNow - Number(payment.amount));
        const commentLine = payment.comment ? `\n💬 <i>${payment.comment}</i>` : "";
        const msg = `💸 <b>${debtorName}</b> вернул <b>${fmt(payment.amount)}</b> из долга <b>${fmt(debt.amount)}</b>.\nОсталось будет: <b>${fmt(remainingAfter)}</b>${commentLine}\n\nПодтвердить получение?`;
        await sendMessage(Number(creditorSettings.telegram_id), msg, {
          inline_keyboard: [[
            { text: "✅ Да, получил", callback_data: `pay_confirm:${paymentId}` },
            { text: "❌ Нет", callback_data: `pay_reject:${paymentId}` },
          ]],
        });
      }
    } else if (event === "partial_payment_confirmed" && paymentId && debtorSettings?.telegram_id) {
      const { data: payment } = await admin.from("debt_payments").select("*").eq("id", paymentId).maybeSingle();
      if (payment) {
        const remaining = Math.max(0, Number(debt.amount) - Number(debt.paid_amount || 0));
        await sendMessage(Number(debtorSettings.telegram_id),
          `✅ Кредитор подтвердил получение <b>${fmt(payment.amount)}</b> по долгу «${debt.description}».\nОсталось: <b>${fmt(remaining)}</b>`);
      }
    } else if (event === "partial_payment_rejected" && paymentId && debtorSettings?.telegram_id) {
      const { data: payment } = await admin.from("debt_payments").select("*").eq("id", paymentId).maybeSingle();
      if (payment) {
        await sendMessage(Number(debtorSettings.telegram_id),
          `❌ Кредитор не подтвердил выплату <b>${fmt(payment.amount)}</b> по долгу «${debt.description}». Свяжитесь с ним.`);
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
