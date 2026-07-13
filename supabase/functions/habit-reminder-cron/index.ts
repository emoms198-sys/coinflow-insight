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
    reply_markup: {
      inline_keyboard: [
        habitId
          ? [{ text: "✅ Выполнено", callback_data: `habit_done:${habitId}` }]
          : [],
        [{ text: "🧊 Открыть Cube", url: "https://cubetracer.com" }],
      ].filter((row) => row.length),
    },
  };
  const r = await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const respText = await r.text();
  let tgOk = r.ok;
  let tgErr = "";
  try {
    const parsed = JSON.parse(respText);
    if (parsed && parsed.ok === false) {
      tgOk = false;
      tgErr = parsed.description || parsed.error || respText;
    }
  } catch { /* non-JSON */ }
  if (!tgOk) {
    console.error("Telegram send fail", r.status, respText);
    throw new Error(`Telegram ${r.status}: ${tgErr || respText}`);
  }
}

function tzOffsetMinutes(tz: string, date: Date): number {
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hour12: false,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
    const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
    const asUTC = Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day),
      Number(parts.hour), Number(parts.minute), Number(parts.second),
    );
    return Math.round((asUTC - date.getTime()) / 60000);
  } catch {
    return 0;
  }
}

function localTimeToUtcMinutes(hhmm: string, tz: string, now: Date): number {
  const [h, m] = hhmm.split(":").map(Number);
  const offset = tzOffsetMinutes(tz, now);
  let utc = h * 60 + m - offset;
  utc = ((utc % 1440) + 1440) % 1440;
  return utc;
}

/** Returns YYYY-MM-DD and weekday(0=Sun..6=Sat) and day-of-month in the given tz. */
function dateInTz(tz: string, date: Date) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short",
  });
  const parts = Object.fromEntries(dtf.formatToParts(date).map((p) => [p.type, p.value]));
  const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: wdMap[parts.weekday] ?? 0,
    dayOfMonth: Number(parts.day),
  };
}

function isHabitVisibleToday(h: any, tz: string, now: Date): boolean {
  const info = dateInTz(tz, now);
  const scheduleType = h.schedule_type || "daily";
  if (scheduleType === "daily") return true;
  if (scheduleType === "once") {
    return !h.show_date || h.show_date === info.date;
  }
  if (scheduleType === "weekly") {
    const wds = Array.isArray(h.weekdays) ? h.weekdays : [];
    return wds.includes(info.weekday);
  }
  if (scheduleType === "monthly") {
    const md = Array.isArray(h.month_days) ? h.month_days : [];
    return md.includes(info.dayOfMonth);
  }
  return true;
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  const cronSecret = Deno.env.get("CRON_SECRET");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const bearer = req.headers.get("Authorization")?.replace("Bearer ", "");
  const hdrSecret = req.headers.get("x-cron-secret");

  // Parse body once (may be empty)
  let payload: any = {};
  try { payload = await req.json(); } catch { /* empty */ }
  const forceTest = payload?.force_test === true;

  // Force-test path: authenticate as end user via their JWT
  if (forceTest) {
    if (!bearer) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...CORS, "Content-Type": "application/json" },
      });
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: `Bearer ${bearer}` } },
    });
    const { data: claims, error: cErr } = await userClient.auth.getClaims(bearer);
    if (cErr || !claims?.claims?.sub) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...CORS, "Content-Type": "application/json" },
      });
    }
    const uid = claims.claims.sub as string;
    const admin = createClient(supabaseUrl, serviceKey);
    const { data: prof } = await admin.from("profiles")
      .select("telegram_chat_id").eq("id", uid).maybeSingle();
    const chatId = prof?.telegram_chat_id ? Number(prof.telegram_chat_id) : null;
    if (!chatId) {
      return new Response(
        JSON.stringify({ ok: false, error: "Telegram не подключён" }),
        { status: 400, headers: { ...CORS, "Content-Type": "application/json" } },
      );
    }
    try {
      await sendMessage(chatId, "✅ <b>Тест Cube: уведомления работают!</b>\n\nТеперь ты будешь получать напоминания о привычках вовремя.");
      await admin.from("notification_logs").insert({
        user_id: uid, scheduled_time: new Date().toISOString(),
        sent_at: new Date().toISOString(), status: "sent",
      });
      return new Response(JSON.stringify({ ok: true, test: true }), {
        headers: { ...CORS, "Content-Type": "application/json" },
      });
    } catch (e) {
      await admin.from("notification_logs").insert({
        user_id: uid, scheduled_time: new Date().toISOString(),
        status: "failed", error_message: String(e),
      });
      return new Response(
        JSON.stringify({ ok: false, error: String(e) }),
        { status: 500, headers: { ...CORS, "Content-Type": "application/json" } },
      );
    }
  }

  const authorized = (cronSecret && hdrSecret === cronSecret) || bearer === serviceKey;
  if (!authorized) return new Response("Unauthorized", { status: 401 });

  const supabase = createClient(supabaseUrl, serviceKey);

  const now = new Date();
  const nowUtcMinutes = now.getUTCHours() * 60 + now.getUTCMinutes();

  const { data: habits, error } = await supabase
    .from("habits")
    .select("id,user_id,name,time,reminder_time_utc,schedule_type,weekdays,month_days,show_date,completed_dates,last_notification_sent,telegram_notifications_enabled")
    .eq("telegram_notifications_enabled", true);

  if (error) {
    console.error("habits query failed", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }

  const userIds = Array.from(new Set((habits ?? []).map((h) => h.user_id)));
  if (userIds.length === 0) return new Response(JSON.stringify({ ok: true, sent: 0 }));

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id,telegram_chat_id,timezone")
    .in("id", userIds);

  const profileMap = new Map<string, { chat_id: number; tz: string }>();
  (profiles ?? []).forEach((p: any) => {
    if (p.telegram_chat_id) {
      profileMap.set(p.id, {
        chat_id: Number(p.telegram_chat_id),
        tz: p.timezone || "Europe/Moscow",
      });
    }
  });

  let sent = 0, skipped = 0, failed = 0;

  for (const h of habits ?? []) {
    const info = profileMap.get(h.user_id);
    if (!info) { skipped++; continue; }

    let utcMinutes: number | null = null;
    if (h.reminder_time_utc) {
      const [uh, um] = String(h.reminder_time_utc).split(":").map(Number);
      utcMinutes = uh * 60 + um;
    } else if (h.time) {
      utcMinutes = localTimeToUtcMinutes(String(h.time).slice(0, 5), info.tz, now);
    }
    if (utcMinutes === null) { skipped++; continue; }

    const diff = ((nowUtcMinutes - utcMinutes) + 1440) % 1440;
    if (diff > 2) { skipped++; continue; }

    if (!isHabitVisibleToday(h, info.tz, now)) { skipped++; continue; }

    const today = dateInTz(info.tz, now).date;
    const completedToday = Array.isArray(h.completed_dates) && h.completed_dates.includes(today);
    if (h.last_notification_sent === today || completedToday) { skipped++; continue; }

    const text = `⚡ <b>Время для привычки «${h.name}»!</b>\n\nОткрой Cube и отметь выполнение 💪`;
    try {
      await sendMessage(info.chat_id, text, h.id);
      await supabase.from("habits").update({ last_notification_sent: today }).eq("id", h.id);
      await supabase.from("notification_logs").insert({
        user_id: h.user_id,
        habit_id: h.id,
        scheduled_time: new Date().toISOString(),
        sent_at: new Date().toISOString(),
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

  return new Response(
    JSON.stringify({ ok: true, sent, skipped, failed, checked: habits?.length ?? 0 }),
    { headers: { "Content-Type": "application/json" } },
  );
});
