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

serve(async (_req) => {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const hh = String(now.getUTCHours()).padStart(2, "0");
  const mm = String(now.getUTCMinutes()).padStart(2, "0");
  const nowMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();

  // Find candidate habits (with notifications on, having a time, not yet sent today)
  const { data: habits, error } = await supabase
    .from("habits")
    .select("id,user_id,name,time,last_notification_sent,telegram_notifications_enabled")
    .eq("telegram_notifications_enabled", true)
    .not("time", "is", null);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const toSend: Array<{ habit: any; chat_id: number }> = [];
  const userIds = Array.from(new Set((habits ?? []).map((h) => h.user_id)));
  if (userIds.length === 0) {
    return new Response(JSON.stringify({ ok: true, sent: 0 }));
  }

  const { data: settings } = await supabase
    .from("user_settings")
    .select("user_id,telegram_id,telegram_connected")
    .in("user_id", userIds)
    .eq("telegram_connected", true);

  const chatByUser = new Map<string, number>();
  (settings ?? []).forEach((s) => {
    if (s.telegram_id) chatByUser.set(s.user_id, Number(s.telegram_id));
  });

  for (const h of habits ?? []) {
    const chat = chatByUser.get(h.user_id);
    if (!chat) continue;
    if (h.last_notification_sent === today) continue;
    if (!h.time) continue;
    // h.time is "HH:MM:SS"
    const [h1, m1] = String(h.time).split(":").map(Number);
    const habitMinutes = h1 * 60 + m1;
    // Trigger when current minute is at or just past habit time (within 2 min window)
    if (nowMinutes >= habitMinutes && nowMinutes - habitMinutes <= 2) {
      toSend.push({ habit: h, chat_id: chat });
    }
  }

  let sent = 0;
  for (const item of toSend) {
    const text = `🔔 <b>Напоминание</b>\n\nПора выполнить привычку:\n\n📌 ${item.habit.name}`;
    await sendMessage(item.chat_id, text);
    await supabase.from("habits")
      .update({ last_notification_sent: today })
      .eq("id", item.habit.id);
    sent++;
  }

  return new Response(JSON.stringify({ ok: true, sent, checked: habits?.length ?? 0, t: `${hh}:${mm}` }), {
    headers: { "Content-Type": "application/json" },
  });
});
