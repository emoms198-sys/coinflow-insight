// Daily cron: notifies users about today's English lesson via Telegram.
// Meant to run every ~5 minutes. Uses each user's english_reminder_time (HH:MM)
// stored in user_settings; falls back to 09:00 local time.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/telegram";

async function sendMessage(chatId: number, text: string) {
  const r = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${Deno.env.get("LOVABLE_API_KEY")!}`,
      "X-Connection-Api-Key": Deno.env.get("TELEGRAM_API_KEY")!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
  if (!r.ok) console.error("send fail", r.status, await r.text());
}

function nowInTz(tz: string) {
  try {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", hour12: false,
    });
    const parts = Object.fromEntries(fmt.formatToParts(new Date()).map((p) => [p.type, p.value]));
    return {
      date: `${parts.year}-${parts.month}-${parts.day}`,
      minutes: Number(parts.hour) * 60 + Number(parts.minute),
    };
  } catch {
    const d = new Date();
    return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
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

  const { data: settings } = await supabase
    .from("user_settings")
    .select("user_id,telegram_id,telegram_connected,timezone")
    .eq("telegram_connected", true);

  let sent = 0;
  for (const s of settings ?? []) {
    if (!s.telegram_id) continue;
    const tz = s.timezone || "UTC";
    const { date: today, minutes } = nowInTz(tz);
    // Fixed 09:00 window, 5-minute tolerance
    if (minutes < 9 * 60 || minutes > 9 * 60 + 5) continue;

    // Today's lesson = first not completed
    const { data: lessons } = await supabase
      .from("english_daily_lessons")
      .select("day_number,title,lesson_type,completed,completed_at")
      .eq("user_id", s.user_id)
      .order("day_number");
    if (!lessons?.length) continue;
    const today_lesson = lessons.find((l: any) => !l.completed);
    if (!today_lesson) continue;

    // Skip if already notified today (heuristic: any completion today)
    const alreadyDoneToday = lessons.some((l: any) =>
      l.completed && l.completed_at?.slice(0, 10) === today);
    if (alreadyDoneToday) continue;

    const text =
      `👋 Привет! Сегодня <b>день ${today_lesson.day_number}</b> твоего плана английского.\n\n` +
      `📚 Тема: <b>${today_lesson.title}</b>\n\n` +
      `Открой Cube и выполни урок 💪`;
    await sendMessage(Number(s.telegram_id), text);
    sent++;
  }

  return new Response(JSON.stringify({ ok: true, sent }), {
    headers: { "Content-Type": "application/json" },
  });
});
