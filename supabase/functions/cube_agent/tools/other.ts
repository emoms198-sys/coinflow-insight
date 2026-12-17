import { z } from "npm:zod@4";
import { defineTool, fail, zDate, zId, type Tool } from "../registry.ts";
import { addDays, daysBetween, endOfMonth, isValidTz } from "../lib/dates.ts";
import { toInt } from "../lib/finance.ts";
import { buildOverview } from "../lib/overview.ts";
import { isSensitiveMemory } from "../lib/policy.ts";

const short = (text: string, n = 80) => (text.length > n ? `${text.slice(0, n)}…` : text);

async function allTransactions(ctx: any, from: string, to: string) {
  const rows: any[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await ctx.db.from("transactions").select("id,type,category,amount,currency")
      .gte("created_at", `${from}T00:00:00`).lt("created_at", `${addDays(to, 1)}T00:00:00`).order("id").range(offset, offset + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export async function loadOverview(ctx: any, period: "today" | "week" | "month") {
  const to = ctx.today;
  const from = period === "today" ? to : period === "week" ? addDays(to, -6) : `${to.slice(0, 7)}-01`;
  const span = daysBetween(from, to) + 1;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -(span - 1));
  const [txs, prevTxs, debts, goals, habits, tasks, words, mastered, lessons, lessonsDone] = await Promise.all([
    allTransactions(ctx, from, to), allTransactions(ctx, prevFrom, prevTo),
    ctx.db.from("debts").select("id,name,amount,total_amount,paid_amount,deadline"),
    ctx.db.from("goals").select("id,name,target_amount,current_amount,deadline"),
    ctx.db.from("habits").select("id,name,schedule_type,weekdays,month_days,show_date,created_at,completed_dates"),
    ctx.db.from("diary_entries").select("id,content,created_at").eq("entry_type", "task").eq("completed", false).order("created_at").limit(200),
    ctx.db.from("words").select("id", { count: "exact", head: true }).not("word", "like", "exam:%"),
    ctx.db.from("words").select("id", { count: "exact", head: true }).eq("mastered", true).not("word", "like", "exam:%"),
    ctx.db.from("english_daily_lessons").select("id", { count: "exact", head: true }),
    ctx.db.from("english_daily_lessons").select("id", { count: "exact", head: true }).eq("completed", true),
  ]);
  return buildOverview({
    today: ctx.today, from, to, txs, prevTxs,
    debts: debts.data ?? [], goals: goals.data ?? [], habits: habits.data ?? [], openTasks: tasks.data ?? [],
    words: { total: words.count ?? 0, mastered: mastered.count ?? 0 }, lessons: { total: lessons.count ?? 0, completed: lessonsDone.count ?? 0 },
  });
}

export const otherTools: Tool[] = [
  defineTool({
    name: "get_overview",
    title: "Собираю общую картину",
    description: "Сводка по всем разделам за период: финансы с сравнением с прошлым периодом, долги и сроки, цели, выполнение привычек, открытые задачи, английский и готовые предупреждения. Основа для ежедневных, недельных и месячных итогов, анализа дисциплины и продуктивности. Все числа посчитаны программно.",
    schema: z.object({ period: z.enum(["today", "week", "month"]).default("week") }),
    risk: "read",
    run: async (ctx, args) => {
      const overview = await loadOverview(ctx, args.period);
      return { ok: true, summary: `Сводка за ${overview.period.from} — ${overview.period.to}`, data: { ...overview, month_end: endOfMonth(ctx.today) } };
    },
  }),
  defineTool({
    name: "get_achievements",
    title: "Смотрю достижения",
    description: "Прогресс достижений: число выполнений привычек, закрытые долги, достигнутые цели, выученные слова.",
    schema: z.object({}),
    risk: "read",
    run: async (ctx) => {
      const [habits, debts, goals, mastered] = await Promise.all([
        ctx.db.from("habits").select("completed_dates"), ctx.db.from("debts").select("amount,total_amount,paid_amount"),
        ctx.db.from("goals").select("target_amount,current_amount"),
        ctx.db.from("words").select("id", { count: "exact", head: true }).eq("mastered", true).not("word", "like", "exam:%"),
      ]);
      const completions = (habits.data ?? []).reduce((s: number, h: any) => s + (Array.isArray(h.completed_dates) ? h.completed_dates.length : 0), 0);
      const paidDebts = (debts.data ?? []).filter((d: any) => toInt(d.paid_amount) >= (toInt(d.total_amount) || toInt(d.amount))).length;
      const doneGoals = (goals.data ?? []).filter((g: any) => toInt(g.current_amount) >= toInt(g.target_amount)).length;
      return {
        ok: true, summary: "Достижения",
        data: {
          habit_completions: completions, habit_milestones: [10, 30, 100, 365].map((n) => ({ target: n, unlocked: completions >= n })),
          debts_total: debts.data?.length ?? 0, debts_closed: paidDebts, goals_total: goals.data?.length ?? 0, goals_reached: doneGoals,
          words_mastered: mastered.count ?? 0,
        },
      };
    },
  }),

  defineTool({
    name: "get_english_progress",
    title: "Смотрю английский",
    description: "Прогресс английского: слова, выученные слова, 30-дневный план и следующий урок.",
    schema: z.object({ search: z.string().max(60).optional().describe("найти слова по части слова или перевода") }),
    risk: "read",
    run: async (ctx, args) => {
      let q = ctx.db.from("words").select("id,word,translation,mastered,created_at").not("word", "like", "exam:%").order("created_at", { ascending: false }).limit(40);
      if (args.search) { const s = args.search.replace(/[%_\\,()]/g, ""); q = q.or(`word.ilike.%${s}%,translation.ilike.%${s}%`); }
      const [words, total, mastered, lessons] = await Promise.all([
        q, ctx.db.from("words").select("id", { count: "exact", head: true }).not("word", "like", "exam:%"),
        ctx.db.from("words").select("id", { count: "exact", head: true }).eq("mastered", true).not("word", "like", "exam:%"),
        ctx.db.from("english_daily_lessons").select("day_number,level,lesson_type,title,completed,completed_at").order("day_number"),
      ]);
      if (words.error) return fail(words.error.message);
      const plan = lessons.data ?? [];
      return {
        ok: true, summary: "Прогресс английского",
        data: {
          words_total: total.count ?? 0, words_mastered: mastered.count ?? 0, words: words.data,
          plan: plan.length ? { level: plan[0].level, done: plan.filter((l: any) => l.completed).length, total: plan.length, next: plan.find((l: any) => !l.completed) ?? null } : null,
        },
      };
    },
  }),
  defineTool({
    name: "add_words",
    title: "Добавляю слова",
    description: "Добавляет английские слова с переводом в словарь пользователя. Уже существующие слова пропускаются.",
    schema: z.object({ items: z.array(z.object({ word: z.string().min(1).max(60), translation: z.string().min(1).max(120), transcription: z.string().max(60).optional() })).min(1).max(30) }),
    risk: "write",
    affected: () => 1,
    run: async (ctx, args) => {
      const names = args.items.map((i) => i.word.trim().toLowerCase());
      const { data: existing } = await ctx.db.from("words").select("word").in("word", names);
      const have = new Set((existing ?? []).map((w: any) => w.word));
      const rows = args.items.filter((i) => !have.has(i.word.trim().toLowerCase()) && !i.word.startsWith("exam:"))
        .map((i) => ({ user_id: ctx.userId, word: i.word.trim().toLowerCase(), translation: i.translation, transcription: i.transcription ?? "", level: 1, mastered: false }));
      if (!rows.length) return { ok: true, summary: "Все слова уже есть в словаре", data: { added: 0, skipped: names.length } };
      const { data, error } = await ctx.db.from("words").insert(rows).select("id,word,translation");
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Добавлено слов: ${data.length}`, data: { added: data, skipped: names.length - data.length },
        card: { kind: "word", screen: "english", title: `Добавлено слов: ${data.length}`, items: data.map((w: any) => `${w.word} — ${w.translation}`).slice(0, 8) },
        undo: [{ op: "delete", table: "words", ids: data.map((w: any) => w.id) }],
      };
    },
  }),
  defineTool({
    name: "set_word_mastered",
    title: "Отмечаю слово",
    description: "Отмечает слово выученным или возвращает его в изучение.",
    schema: z.object({ word_id: zId, mastered: z.boolean() }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("words").select("*").eq("id", args.word_id).maybeSingle();
      if (!before) return fail("Слово не найдено");
      const { error } = await ctx.db.from("words").update({ mastered: args.mastered }).eq("id", args.word_id);
      if (error) return fail(error.message);
      return {
        ok: true, summary: `«${before.word}» — ${args.mastered ? "выучено" : "в изучении"}`, data: { id: before.id, mastered: args.mastered },
        card: { kind: "word", screen: "english", title: before.word, subtitle: args.mastered ? "Отмечено выученным" : "Возвращено в изучение" },
        undo: [{ op: "update", table: "words", id: before.id, values: { mastered: before.mastered } }],
      };
    },
  }),
  defineTool({
    name: "complete_english_lesson",
    title: "Отмечаю урок",
    description: "Отмечает урок 30-дневного плана пройденным по номеру дня.",
    schema: z.object({ day_number: z.number().int().min(1).max(30) }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("english_daily_lessons").select("id,title,completed,completed_at").eq("day_number", args.day_number).maybeSingle();
      if (!before) return fail("Урок не найден: план ещё не создан");
      if (before.completed) return { ok: true, summary: `Урок ${args.day_number} уже пройден`, data: { already: true } };
      const { error } = await ctx.db.from("english_daily_lessons").update({ completed: true, completed_at: ctx.now.toISOString() }).eq("id", before.id);
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Урок ${args.day_number} пройден`, data: { day_number: args.day_number },
        card: { kind: "word", screen: "english", title: `Урок ${args.day_number}: ${before.title}`, subtitle: "Отмечен пройденным" },
        undo: [{ op: "update", table: "english_daily_lessons", id: before.id, values: { completed: false, completed_at: null } }],
      };
    },
  }),

  defineTool({
    name: "list_chats",
    title: "Смотрю переписки",
    description: "Список личных чатов, групп и сообществ пользователя с числом непрочитанных. Содержимое чужих сообщений ассистенту недоступно.",
    schema: z.object({}),
    risk: "read",
    run: async (ctx) => {
      const { data, error } = await ctx.db.rpc("list_cube_conversations");
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Переписок: ${data.length}`,
        data: { chats: data.map((c: any) => ({ conversation_id: c.conversation_id, type: c.type, title: c.title || c.other_full_name || c.other_username || "Личный чат", role: c.role, unread: Number(c.unread_count || 0), last_message_at: c.last_message_created_at })) },
      };
    },
  }),
  defineTool({
    name: "send_chat_message",
    title: "Отправляю сообщение",
    description: "Отправляет текстовое сообщение в переписку Cube Chat от имени пользователя. Всегда требует подтверждения кнопкой: сообщение увидят другие люди и отменить отправку нельзя.",
    schema: z.object({ conversation_id: zId, text: z.string().min(1).max(4000) }),
    risk: "confirm",
    preview: async (ctx, a) => {
      const { data } = await ctx.db.rpc("list_cube_conversations");
      const chat = (data ?? []).find((c: any) => c.conversation_id === a.conversation_id);
      const title = chat ? (chat.title || chat.other_full_name || chat.other_username || "Личный чат") : "переписка не найдена";
      return { summary: `Отправить сообщение в «${title}»`, card: { kind: "message", screen: "chats", title: `Отправить в «${title}»`, items: [short(a.text, 300)] } };
    },
    run: async (ctx, a) => {
      const { data, error } = await ctx.db.from("messages").insert({ conversation_id: a.conversation_id, sender_id: ctx.userId, content: a.text, message_type: "text" }).select("id").single();
      if (error) return fail(error.code === "42501" ? "Нет права писать в эту переписку" : error.message);
      return { ok: true, summary: "Сообщение отправлено", data: { message_id: data.id }, card: { kind: "message", screen: "chats", title: "Сообщение отправлено", items: [short(a.text, 300)] } };
    },
  }),

  defineTool({
    name: "update_app_settings",
    title: "Меняю настройки",
    description: "Меняет настройки приложения: часовой пояс (IANA, например Europe/Moscow), тему оформления, язык интерфейса, валюту по умолчанию.",
    schema: z.object({
      timezone: z.string().max(64).optional(), theme: z.enum(["dark", "light", "purple", "blue", "cyan", "glass"]).optional(),
      language: z.enum(["ru", "en"]).optional(), currency: z.enum(["$", "₽", "€", "£", "¥", "SM"]).optional(),
    }),
    risk: "write",
    run: async (ctx, args) => {
      const changed: string[] = [];
      const result: any = { ok: true, client: [], undo: [] };
      if (args.timezone) {
        if (!isValidTz(args.timezone)) return fail("Неизвестный часовой пояс");
        const { data: before } = await ctx.db.from("profiles").select("timezone").eq("id", ctx.userId).maybeSingle();
        if (!before) return fail("Профиль не найден");
        const { error } = await ctx.db.from("profiles").update({ timezone: args.timezone }).eq("id", ctx.userId);
        if (error) return fail(error.message);
        result.undo.push({ op: "update", table: "profiles", id: ctx.userId, values: { timezone: before.timezone } });
        changed.push(`часовой пояс ${args.timezone}`);
      }
      if (args.theme) { result.client.push({ type: "set_theme", value: args.theme }); changed.push(`тема ${args.theme}`); }
      if (args.language) { result.client.push({ type: "set_language", value: args.language }); changed.push(`язык ${args.language}`); }
      if (args.currency) { result.client.push({ type: "set_currency", value: args.currency }); changed.push(`валюта ${args.currency}`); }
      if (!changed.length) return fail("Не указано, что изменить");
      return { ...result, summary: `Настройки: ${changed.join(", ")}`, data: { changed }, card: { kind: "settings", screen: "dashboard", title: "Настройки изменены", items: changed } };
    },
  }),
  defineTool({
    name: "open_screen",
    title: "Открываю раздел",
    description: "Открывает раздел приложения: dashboard финансы, habits привычки, diary дневник и Mind Map, english английский, chats переписки. Только когда пользователь просит перейти.",
    schema: z.object({ screen: z.enum(["dashboard", "habits", "diary", "english", "chats"]) }),
    risk: "read",
    run: async (_ctx, args) => ({ ok: true, summary: "Раздел открыт", client: [{ type: "open_screen", screen: args.screen }] }),
  }),

  defineTool({
    name: "remember",
    title: "Запоминаю",
    description: "Сохраняет в долговременную память сведение о пользователе, полезное в будущих разговорах: предпочтение, цель, график, важную дату, постоянную инструкцию. Одно короткое утверждение. Нельзя сохранять пароли, ключи, номера карт. С memory_id заменяет существующую запись.",
    schema: z.object({ content: z.string().min(3).max(500), kind: z.enum(["preference", "goal", "schedule", "instruction", "fact", "date"]), memory_id: zId.optional() }),
    risk: "write",
    run: async (ctx, args) => {
      if (!ctx.memoryEnabled) return fail("Память отключена пользователем");
      if (isSensitiveMemory(args.content)) return fail("Пароли, ключи и номера карт в память не сохраняются");
      if (args.memory_id) {
        const { data: before } = await ctx.db.from("ai_memory").select("*").eq("id", args.memory_id).maybeSingle();
        if (!before) return fail("Запись памяти не найдена");
        const { error } = await ctx.db.from("ai_memory").update({ content: args.content, kind: args.kind, updated_at: ctx.now.toISOString() }).eq("id", args.memory_id);
        if (error) return fail(error.message);
        return { ok: true, summary: "Память обновлена", data: { id: before.id }, card: { kind: "memory", screen: "ai_chat", title: "Память обновлена", items: [args.content] }, undo: [{ op: "update", table: "ai_memory", id: before.id, values: { content: before.content, kind: before.kind } }] };
      }
      const { count } = await ctx.db.from("ai_memory").select("id", { count: "exact", head: true });
      if ((count ?? 0) >= 100) return fail("Память заполнена: 100 записей. Удали лишние в центре управления");
      const { data, error } = await ctx.db.from("ai_memory").insert({ user_id: ctx.userId, content: args.content, kind: args.kind }).select("id").single();
      if (error) return fail(error.message);
      return { ok: true, summary: "Запомнил", data: { id: data.id }, card: { kind: "memory", screen: "ai_chat", title: "Запомнил", items: [args.content] }, undo: [{ op: "delete", table: "ai_memory", ids: [data.id] }] };
    },
  }),
  defineTool({
    name: "forget",
    title: "Забываю",
    description: "Удаляет запись из долговременной памяти по id (id есть в блоке памяти).",
    schema: z.object({ memory_id: zId }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("ai_memory").select("*").eq("id", args.memory_id).maybeSingle();
      if (!before) return fail("Запись памяти не найдена");
      const { error } = await ctx.db.from("ai_memory").delete().eq("id", args.memory_id);
      if (error) return fail(error.message);
      return { ok: true, summary: "Забыл", data: { id: before.id }, card: { kind: "memory", screen: "ai_chat", title: "Удалено из памяти", items: [before.content] }, undo: [{ op: "insert", table: "ai_memory", rows: [before] }] };
    },
  }),
];
