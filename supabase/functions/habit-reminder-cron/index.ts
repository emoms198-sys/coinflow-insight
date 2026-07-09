import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

async function sendMessage(chatId: number, text: string, habitId?: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY")!;
  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
  };
  if (habitId) {
    body.reply_markup = {
      inline_keyboard: [[
        { text: "✅ Выполнено", callback_data: `habit_done:${habitId}` },
      ]],
    };
  }
  const r = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!r.ok) {
    const errText = await r.text();
    console.error("send fail", r.status, errText);
    throw new Error(`Telegram ${r.status}: ${errText}`);
  }
}

// Returns { date: 'YYYY-MM-DD', minutes: HH*60+MM } in the given IANA timezone.
function nowInTz(tz: string) {
  try {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    const minutes = Number(parts.hour) * 60 + Number(parts.minute);
    return { date, minutes };
  } catch {
    const d = new Date();
    return {
      date: d.toISOString().slice(0, 10),
      minutes: d.getUTCHours() * 60 + d.getUTCMinutes(),
    };
  }
}

serve(async (req) => {
  const cronSecret = Deno.env.get("CRON_SECRET");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const bearer = req.headers.get("Authorization")?.replace("Bearer ", "");
  const hdrSecret = req.headers.get("x-cron-secret");
  const authorized =
    (cronSecret && hdrSecret === cronSecret) || bearer === serviceKey;
  if (!authorized) {
    return new Response("Unauthorized", { status: 401 });
  }
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: habits, error } = await supabase
    .from("habits")
    .select("id,user_id,name,time,last_notification_sent,telegram_notifications_enabled,completed_dates")
    .eq("telegram_notifications_enabled", true)
    .not("time", "is", null);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const userIds = Array.from(new Set((habits ?? []).map((h) => h.user_id)));
  if (userIds.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }));
  }

  const { data: settings } = await supabase
    .from("user_settings")
    .select("user_id,telegram_id,telegram_connected,timezone")
    .in("user_id", userIds)
    .eq("telegram_connected", true);

  const userInfo = new Map<string, { chat_id: number; tz: string }>();
  (settings ?? []).forEach((s) => {
    if (s.telegram_id) {
      userInfo.set(s.user_id, { chat_id: Number(s.telegram_id), tz: s.timezone || "UTC" });
    }
  });

  let sent = 0;
  let skipped = 0;
  let failed = 0;

  for (const h of habits ?? []) {
    const info = userInfo.get(h.user_id);
    if (!info || !h.time) { skipped++; continue; }

    const { date: today, minutes: nowMinutes } = nowInTz(info.tz);
    const [h1, m1] = String(h.time).split(":").map(Number);
    const habitMinutes = h1 * 60 + m1;

    // Skip if already sent today or already completed today
    const completedToday = Array.isArray(h.completed_dates) && h.completed_dates.includes(today);
    if (h.last_notification_sent === today || completedToday) {
      skipped++;
      continue;
    }

    // Fire when we're within 0..2 minutes past scheduled time (cron runs every minute)
    if (nowMinutes < habitMinutes || nowMinutes - habitMinutes > 2) {
      continue;
    }

    const text = `⚡ <b>Время для привычки «${h.name}»!</b>\n\nТы можешь это сделать. Открой Cube и отметь выполнение.`;
    try {
      await sendMessage(info.chat_id, text, h.id);
      await supabase.from("habits")
        .update({ last_notification_sent: today })
        .eq("id", h.id);
      await supabase.from("notification_logs").insert({
        user_id: h.user_id,
        habit_id: h.id,
        scheduled_time: new Date().toISOString(),
        status: "sent",
      });
      sent++;
    } catch (e) {
      failed++;
      await supabase.from("notification_logs").insert({
        user_id: h.user_id,
        habit_id: h.id,
        scheduled_time: new Date().toISOString(),
        status: "failed",
        error_message: String(e),
      });
    }
  }

  return new Response(JSON.stringify({ ok: true, sent, skipped, failed, checked: habits?.length ?? 0 }), {
    headers: { "Content-Type": "application/json" },
  });
});
