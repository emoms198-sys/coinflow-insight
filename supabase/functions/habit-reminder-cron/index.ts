import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

async function sendMessage(chatId: number, text: string) {
  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
  const TELEGRAM_API_KEY = Deno.env.get("TELEGRAM_API_KEY")!;
  const r = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
  if (!r.ok) console.error("send fail", r.status, await r.text());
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

serve(async (_req) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const { data: habits, error } = await supabase
    .from("habits")
    .select("id,user_id,name,time,last_notification_sent,telegram_notifications_enabled")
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

  const toSend: Array<{ habit: any; chat_id: number; today: string }> = [];
  const diagnostics: any[] = [];
  for (const h of habits ?? []) {
    const info = userInfo.get(h.user_id);
    if (!info) continue;
    if (!h.time) continue;
    const { date: today, minutes: nowMinutes } = nowInTz(info.tz);
    const [h1, m1] = String(h.time).split(":").map(Number);
    const habitMinutes = h1 * 60 + m1;
    diagnostics.push({
      habit: h.name, habit_time: h.time, user_tz: info.tz,
      local_today: today, local_minutes: nowMinutes, habit_minutes: habitMinutes,
      last_sent: h.last_notification_sent, utc_now: new Date().toISOString(),
    });
    if (h.last_notification_sent === today) continue;
    if (nowMinutes >= habitMinutes && nowMinutes - habitMinutes <= 2) {
      toSend.push({ habit: h, chat_id: info.chat_id, today });
    }
  }
  console.log("habit-reminder-cron diagnostics", JSON.stringify(diagnostics));


  let sent = 0;
  for (const item of toSend) {
    const text = `🔔 <b>Напоминание</b>\n\nПора выполнить привычку:\n\n📌 ${item.habit.name}`;
    await sendMessage(item.chat_id, text);
    await supabase.from("habits")
      .update({ last_notification_sent: item.today })
      .eq("id", item.habit.id);
    sent++;
  }

  return new Response(JSON.stringify({ ok: true, sent, checked: habits?.length ?? 0 }), {
    headers: { "Content-Type": "application/json" },
  });
});
