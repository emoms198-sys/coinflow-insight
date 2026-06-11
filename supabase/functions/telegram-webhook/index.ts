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
  await fetch(`${GATEWAY_URL}/sendMessage`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${LOVABLE_API_KEY}`,
      "X-Connection-Api-Key": TELEGRAM_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
  });
}

// ---------- Command parser ----------

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  transport: ["бензин", "такси", "метро", "транспорт", "авто", "машина", "проезд", "топливо"],
  food: ["еда", "продукты", "кафе", "ресторан", "обед", "ужин", "завтрак", "кофе", "доставка"],
  shopping: ["покупки", "одежда", "магазин", "обувь", "шопинг"],
  bills: ["счёт", "счет", "счета", "коммуналка", "аренда", "квартира", "интернет", "связь"],
  entertainment: ["развлечения", "кино", "игры", "концерт", "клуб", "бар"],
  health: ["здоровье", "врач", "лекарства", "аптека", "спортзал", "фитнес"],
  education: ["образование", "курс", "книга", "учеба", "учёба"],
  salary: ["зарплата", "оклад", "зп"],
  freelance: ["фриланс", "клиент", "заказ", "продажа", "проект"],
};

function detectCategory(text: string, type: "income" | "expense"): { category: string; description: string } {
  const lower = text.toLowerCase();
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    for (const w of words) {
      if (lower.includes(w)) {
        return { category: cat, description: text.trim() || cat };
      }
    }
  }
  return { category: "other", description: text.trim() || (type === "income" ? "Доход" : "Расход") };
}

function extractAmount(text: string): { amount: number | null; rest: string } {
  const m = text.match(/(-?\d+[.,]?\d*)/);
  if (!m) return { amount: null, rest: text.trim() };
  const amount = parseFloat(m[1].replace(",", "."));
  const rest = (text.slice(0, m.index!) + text.slice(m.index! + m[0].length)).replace(/\s+/g, " ").trim();
  return { amount, rest };
}

function extractTime(text: string): { time: string | null; rest: string } {
  const m = text.match(/(\d{1,2}):(\d{2})/);
  if (!m) return { time: null, rest: text.trim() };
  const h = String(Math.min(23, parseInt(m[1]))).padStart(2, "0");
  const mm = String(Math.min(59, parseInt(m[2]))).padStart(2, "0");
  const rest = (text.slice(0, m.index!) + text.slice(m.index! + m[0].length)).replace(/\s+/g, " ").trim();
  return { time: `${h}:${mm}:00`, rest };
}

type ParseResult =
  | { kind: "expense" | "income"; amount: number; category: string; description: string }
  | { kind: "debt_reduce" | "debt_close"; amount: number; name: string | null }
  | { kind: "goal_add" | "goal_sub"; amount: number; name: string | null }
  | { kind: "habit"; name: string; time: string | null }
  | { kind: "task"; text: string; time: string | null; when: "today" | "tomorrow" | null }
  | { kind: "note"; text: string }
  | { kind: "help" }
  | { kind: "unknown" };

function parse(raw: string): ParseResult {
  const text = raw.trim();
  if (!text) return { kind: "unknown" };
  const lower = text.toLowerCase();

  if (lower === "/help" || lower === "помощь" || lower === "/start") return { kind: "help" };

  // Helper: word boundary that works with Cyrillic (\b in JS regex is ASCII-only)
  const WB = "(?=\\s|$)";

  // Finance
  if (new RegExp("^расход" + WB, "i").test(lower)) {
    const body = text.replace(/^расход\s*/i, "");
    const { amount, rest } = extractAmount(body);
    if (amount == null) return { kind: "unknown" };
    const { category, description } = detectCategory(rest, "expense");
    return { kind: "expense", amount, category, description };
  }
  if (new RegExp("^доход" + WB, "i").test(lower)) {
    const body = text.replace(/^доход\s*/i, "");
    const { amount, rest } = extractAmount(body);
    if (amount == null) return { kind: "unknown" };
    const { category, description } = detectCategory(rest, "income");
    return { kind: "income", amount, category, description };
  }

  // Debts
  if (new RegExp("^(минус из долга|закрыл долг|оплатил долг)" + WB, "i").test(lower)) {
    const body = text.replace(/^(минус из долга|закрыл долг|оплатил долг)\s*/i, "");
    const { amount, rest } = extractAmount(body);
    if (amount == null) return { kind: "unknown" };
    return { kind: /закрыл/i.test(lower) ? "debt_close" : "debt_reduce", amount, name: rest || null };
  }

  // Goals
  if (new RegExp("^(добавь в цель|плюс в цель)" + WB, "i").test(lower)) {
    const body = text.replace(/^(добавь в цель|плюс в цель)\s*/i, "");
    const { amount, rest } = extractAmount(body);
    if (amount == null) return { kind: "unknown" };
    return { kind: "goal_add", amount, name: rest || null };
  }
  if (new RegExp("^минус из цели" + WB, "i").test(lower)) {
    const body = text.replace(/^минус из цели\s*/i, "");
    const { amount, rest } = extractAmount(body);
    if (amount == null) return { kind: "unknown" };
    return { kind: "goal_sub", amount, name: rest || null };
  }

  // Habit
  if (new RegExp("^привычка" + WB, "i").test(lower)) {
    const body = text.replace(/^привычка\s*/i, "");
    const { time, rest } = extractTime(body);
    const name = rest || body.trim();
    if (!name) return { kind: "unknown" };
    return { kind: "habit", name, time };
  }

  // Task
  if (new RegExp("^задача" + WB, "i").test(lower)) {
    let body = text.replace(/^задача\s*/i, "");
    const { time, rest: r1 } = extractTime(body);
    body = r1;
    let when: "today" | "tomorrow" | null = null;
    const todayRe = /(^|\s)сегодня(\s|$)/i;
    const tomorrowRe = /(^|\s)завтра(\s|$)/i;
    if (todayRe.test(body)) { when = "today"; body = body.replace(todayRe, " ").trim(); }
    else if (tomorrowRe.test(body)) { when = "tomorrow"; body = body.replace(tomorrowRe, " ").trim(); }
    body = body.replace(/\s+/g, " ").trim();
    if (!body) return { kind: "unknown" };
    return { kind: "task", text: body, time, when };
  }

  // Note
  if (new RegExp("^заметка" + WB, "i").test(lower)) {
    const body = text.replace(/^заметка\s*/i, "").trim();
    if (!body) return { kind: "unknown" };
    return { kind: "note", text: body };
  }

  return { kind: "unknown" };
}


const HELP_TEXT =
  `🤖 <b>Cube Quick Capture</b>

💰 <b>Финансы</b>
• <code>Расход 150</code>
• <code>Расход бензин 3000</code>
• <code>Доход 5000</code>
• <code>Доход клиент 15000</code>

💳 <b>Долги</b>
• <code>Минус из долга 5000</code>
• <code>Закрыл долг 5000</code>

🎯 <b>Цели</b>
• <code>Добавь в цель 4000</code>
• <code>Плюс в цель 3000</code>
• <code>Минус из цели 1000</code>

🔥 <b>Привычки</b>
• <code>Привычка бег 06:00</code>

📝 <b>Задачи и заметки</b>
• <code>Задача клиент завтра 14:00</code>
• <code>Заметка идея бизнеса</code>

Категории определяются автоматически по ключевым словам.`;

async function handleCommand(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  chatId: number,
  cmd: ParseResult,
) {
  switch (cmd.kind) {
    case "expense":
    case "income": {
      const type = cmd.kind === "expense" ? "expense" : "income";
      const { error } = await supabase.from("transactions").insert({
        user_id: userId, type, amount: cmd.amount,
        category: cmd.category, description: cmd.description,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      const emoji = type === "expense" ? "💸" : "💰";
      const verb = type === "expense" ? "Расход" : "Доход";
      return sendMessage(chatId, `${emoji} <b>${verb}</b> ${cmd.amount} (${cmd.category})\n${cmd.description}`);
    }
    case "debt_reduce":
    case "debt_close": {
      let query = supabase.from("debts").select("id,name,paid_amount,total_amount").eq("user_id", userId);
      if (cmd.name) query = query.ilike("name", `%${cmd.name}%`);
      const { data: debts } = await query.order("created_at", { ascending: false }).limit(1);
      const debt: any = debts?.[0];
      if (!debt) return sendMessage(chatId, "❌ Долг не найден. Создайте его в приложении.");
      const newPaid = cmd.kind === "debt_close"
        ? Number(debt.total_amount)
        : Math.min(Number(debt.total_amount), Number(debt.paid_amount) + cmd.amount);
      const { error } = await supabase.from("debts").update({ paid_amount: newPaid, amount: Math.max(0, Number(debt.total_amount) - newPaid) }).eq("id", debt.id);
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `💳 Долг <b>${debt.name}</b>: оплачено ${newPaid} из ${debt.total_amount}`);
    }
    case "goal_add":
    case "goal_sub": {
      let query = supabase.from("goals").select("id,name,current_amount,target_amount").eq("user_id", userId);
      if (cmd.name) query = query.ilike("name", `%${cmd.name}%`);
      const { data: goals } = await query.order("created_at", { ascending: false }).limit(1);
      const goal: any = goals?.[0];
      if (!goal) return sendMessage(chatId, "❌ Цель не найдена. Создайте её в приложении.");
      const delta = cmd.kind === "goal_add" ? cmd.amount : -cmd.amount;
      const newAmount = Math.max(0, Number(goal.current_amount) + delta);
      const { error } = await supabase.from("goals").update({
        current_amount: newAmount,
        is_completed: newAmount >= Number(goal.target_amount),
      }).eq("id", goal.id);
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `🎯 Цель <b>${goal.name}</b>: ${newAmount} / ${goal.target_amount}`);
    }
    case "habit": {
      const { error } = await supabase.from("habits").insert({
        user_id: userId, name: cmd.name, time: cmd.time, schedule_type: "daily",
        notification_enabled: true, telegram_notifications_enabled: !!cmd.time,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `🔥 Привычка <b>${cmd.name}</b>${cmd.time ? ` в ${cmd.time.slice(0, 5)}` : ""} создана`);
    }
    case "task": {
      const prefix = cmd.when === "tomorrow" ? "[Завтра" : cmd.when === "today" ? "[Сегодня" : null;
      const timeStr = cmd.time ? ` ${cmd.time.slice(0, 5)}` : "";
      const fullText = prefix ? `${prefix}${timeStr}] ${cmd.text}` : `${cmd.text}${timeStr ? ` (${timeStr.trim()})` : ""}`;
      const { error } = await supabase.from("diary_entries").insert({
        user_id: userId, content: fullText, entry_type: "task", completed: false,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `✅ Задача: ${fullText}`);
    }
    case "note": {
      const { error } = await supabase.from("diary_entries").insert({
        user_id: userId, content: cmd.text, entry_type: "note", completed: false,
      });
      if (error) return sendMessage(chatId, `❌ Ошибка: ${error.message}`);
      return sendMessage(chatId, `📝 Заметка сохранена: ${cmd.text}`);
    }
    case "help":
      return sendMessage(chatId, HELP_TEXT);
    case "unknown":
    default:
      return sendMessage(chatId, "🤔 Не понял команду. Отправьте <code>помощь</code> для списка команд.");
  }
}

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

  const text: string = message.text ?? "";
  const chatId: number = message.chat.id;

  // /start with link code
  if (text.startsWith("/start")) {
    const parts = text.split(/\s+/);
    const code = parts[1]?.trim();
    if (!code) {
      await sendMessage(chatId,
        "👋 Привет! Это <b>Cube</b>.\n\nОткройте Настройки → Telegram в приложении и нажмите «Подключить Telegram», чтобы привязать аккаунт.\n\n" + HELP_TEXT);
      return new Response(JSON.stringify({ ok: true }));
    }
    const { data: row } = await supabase
      .from("user_settings").select("user_id").eq("telegram_link_code", code).maybeSingle();
    if (!row) {
      await sendMessage(chatId, "❌ Код устарел или недействителен. Сгенерируйте новый в приложении.");
      return new Response(JSON.stringify({ ok: true }));
    }
    await supabase.from("user_settings").update({
      telegram_id: chatId, telegram_connected: true, telegram_link_code: null,
    }).eq("user_id", row.user_id);
    await sendMessage(chatId,
      "✅ <b>Telegram подключен!</b>\nТеперь вы можете отправлять команды для добавления данных в Cube.\n\n" + HELP_TEXT);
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
    await sendMessage(chatId, "🔒 Аккаунт не привязан. Откройте Cube → Настройки → Telegram и подключите бота.");
    return new Response(JSON.stringify({ ok: true }));
  }

  const cmd = parse(text);
  console.log("[telegram-webhook]", JSON.stringify({ chat_id: chatId, text, parsed: cmd }));
  await handleCommand(supabase, settings.user_id, chatId, cmd);


  return new Response(JSON.stringify({ ok: true }));
});
