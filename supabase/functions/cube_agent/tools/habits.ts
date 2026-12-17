import { z } from "npm:zod@4";
import { defineTool, deleteRows, fail, previewRows, zDate, zId, zIds, zTime, type Tool } from "../registry.ts";
import { addDays, isHabitScheduledOn, localTimeToUtc } from "../lib/dates.ts";

const zSchedule = z.enum(["once", "daily", "weekly", "monthly"]);
const zWeekdays = z.array(z.number().int().min(0).max(6)).max(7).describe("Дни недели: 0 воскресенье, 1 понедельник … 6 суббота");
const zMonthDays = z.array(z.number().int().min(1).max(31)).max(31);
const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

function scheduleText(h: any): string {
  const time = h.time ? ` в ${String(h.time).slice(0, 5)}` : "";
  if (h.schedule_type === "once") return `один раз ${h.show_date ?? ""}${time}`.trim();
  if (h.schedule_type === "weekly") return `по ${(h.weekdays ?? []).map((d: number) => WD[d]).join(", ")}${time}`;
  if (h.schedule_type === "monthly") return `ежемесячно ${(h.month_days ?? []).join(", ")} числа${time}`;
  return `ежедневно${time}`;
}
const habitLabel = (h: any) => `${h.name} · ${scheduleText(h)}`;
const habitView = (h: any, date: string) => {
  const done: string[] = Array.isArray(h.completed_dates) ? h.completed_dates : [];
  return {
    id: h.id, name: h.name, schedule_type: h.schedule_type, time: h.time ? String(h.time).slice(0, 5) : null,
    weekdays: h.weekdays, month_days: h.month_days, date: h.show_date, duration_minutes: h.duration || 0,
    telegram_reminder: h.telegram_notifications_enabled === true,
    planned_on_date: isHabitScheduledOn(h, date), done_on_date: done.includes(date),
    done_last_7_days: done.filter((d) => d > addDays(date, -7) && d <= date).length,
  };
};

export const habitTools: Tool[] = [
  defineTool({
    name: "list_habits",
    title: "Смотрю привычки и напоминания",
    description: "Привычки, разовые события и напоминания пользователя с id, расписанием и отметкой выполнения на дату (по умолчанию сегодня).",
    schema: z.object({ date: zDate.optional() }),
    risk: "read",
    run: async (ctx, args) => {
      const { data, error } = await ctx.db.from("habits").select("*").order("created_at");
      if (error) return fail(error.message);
      const date = args.date ?? ctx.today;
      return { ok: true, summary: `Привычек и напоминаний: ${data.length}`, data: { date, habits: data.map((h: any) => habitView(h, date)) } };
    },
  }),
  defineTool({
    name: "add_habit",
    title: "Создаю привычку или напоминание",
    description: "Создаёт привычку, разовое событие или напоминание в разделе «Привычки». schedule_type: once — один раз в дату date (события, тренировка завтра, «напомни позвонить»); daily — каждый день; weekly — по дням недели weekdays; monthly — по числам month_days. Интервалы вроде «каждые три дня» приложение не поддерживает: предложи пользователю дни недели. Напоминание в Telegram приходит во время time, если Telegram подключён.",
    schema: z.object({
      name: z.string().min(1).max(120), schedule_type: zSchedule, date: zDate.optional(), time: zTime.optional(),
      weekdays: zWeekdays.optional(), month_days: zMonthDays.optional(), duration_minutes: z.number().int().min(0).max(1440).optional(),
      telegram_reminder: z.boolean().optional(),
    }),
    risk: "write",
    run: async (ctx, args) => {
      if (args.schedule_type === "weekly" && !args.weekdays?.length) return fail("Для еженедельной привычки нужны дни недели");
      if (args.schedule_type === "monthly" && !args.month_days?.length) return fail("Для ежемесячной привычки нужны числа месяца");
      if (args.schedule_type === "once" && args.date && args.date < ctx.today) return fail("Дата уже прошла");
      const telegram = Boolean(args.time) && ctx.telegramConnected && args.telegram_reminder !== false;
      const { data, error } = await ctx.db.from("habits").insert({
        user_id: ctx.userId, name: args.name, category: "", category_id: "",
        time: args.time ?? null, reminder_time_utc: args.time ? localTimeToUtc(args.time, ctx.tz, ctx.now) : null,
        duration: args.duration_minutes ?? 0, completed: false,
        weekdays: args.schedule_type === "weekly" ? args.weekdays : [], month_days: args.schedule_type === "monthly" ? args.month_days : [],
        schedule_type: args.schedule_type, show_date: args.schedule_type === "once" ? (args.date ?? ctx.today) : null,
        repeat_count: 1, completed_dates: [], notification_enabled: true, telegram_notifications_enabled: telegram,
      }).select("*").single();
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Создано: ${habitLabel(data)}`,
        data: { ...habitView(data, ctx.today), telegram_connected: ctx.telegramConnected, reminder_note: args.time ? (telegram ? "Напоминание придёт в Telegram" : "Telegram не подключён: запись видна в приложении, сообщение не придёт") : "Без времени напоминание не отправляется" },
        card: { kind: "habit", screen: "habits", title: data.name, subtitle: `${scheduleText(data)}${telegram ? " · напоминание в Telegram" : ""}` },
        undo: [{ op: "delete", table: "habits", ids: [data.id] }],
      };
    },
  }),
  defineTool({
    name: "update_habit",
    title: "Меняю привычку",
    description: "Изменяет название, расписание, дату или время привычки, события или напоминания по id. Перенос срока — это изменение date или time.",
    schema: z.object({
      habit_id: zId, name: z.string().min(1).max(120).optional(), schedule_type: zSchedule.optional(), date: zDate.optional(),
      time: zTime.nullable().optional(), weekdays: zWeekdays.optional(), month_days: zMonthDays.optional(),
      duration_minutes: z.number().int().min(0).max(1440).optional(), telegram_reminder: z.boolean().optional(),
    }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("habits").select("*").eq("id", args.habit_id).maybeSingle();
      if (!before) return fail("Привычка не найдена");
      const values: Record<string, unknown> = {};
      if (args.name) values.name = args.name;
      if (args.schedule_type) values.schedule_type = args.schedule_type;
      if (args.date) values.show_date = args.date;
      if (args.time !== undefined) { values.time = args.time; values.reminder_time_utc = args.time ? localTimeToUtc(args.time, ctx.tz, ctx.now) : null; }
      if (args.weekdays) values.weekdays = args.weekdays;
      if (args.month_days) values.month_days = args.month_days;
      if (args.duration_minutes !== undefined) values.duration = args.duration_minutes;
      if (args.telegram_reminder !== undefined) values.telegram_notifications_enabled = args.telegram_reminder && ctx.telegramConnected;
      if (!Object.keys(values).length) return fail("Не указано, что изменить");
      const type = (values.schedule_type ?? before.schedule_type) as string;
      if (type === "once" && !(values.show_date ?? before.show_date)) values.show_date = ctx.today;
      if (type === "weekly" && !((values.weekdays ?? before.weekdays) as unknown[])?.length) return fail("Для еженедельной привычки нужны дни недели");
      if (type === "monthly" && !((values.month_days ?? before.month_days) as unknown[])?.length) return fail("Для ежемесячной привычки нужны числа месяца");
      const { data, error } = await ctx.db.from("habits").update(values).eq("id", args.habit_id).select("*").single();
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Изменено: ${habitLabel(data)}`, data: habitView(data, ctx.today),
        card: { kind: "habit", screen: "habits", title: `${data.name} — изменено`, subtitle: scheduleText(data) },
        undo: [{ op: "update", table: "habits", id: data.id, values: Object.fromEntries(Object.keys(values).map((k) => [k, before[k]])) }],
      };
    },
  }),
  defineTool({
    name: "set_habit_done",
    title: "Отмечаю привычку",
    description: "Отмечает привычку выполненной или снимает отметку за дату (по умолчанию сегодня).",
    schema: z.object({ habit_id: zId, done: z.boolean().default(true), date: zDate.optional() }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("habits").select("*").eq("id", args.habit_id).maybeSingle();
      if (!before) return fail("Привычка не найдена");
      const date = args.date ?? ctx.today;
      if (date > ctx.today) return fail("Нельзя отметить будущую дату");
      const current: string[] = Array.isArray(before.completed_dates) ? before.completed_dates : [];
      const next = args.done ? [...new Set([...current, date])] : current.filter((d) => d !== date);
      const { error } = await ctx.db.from("habits").update({ completed_dates: next, completed: next.includes(ctx.today) }).eq("id", args.habit_id);
      if (error) return fail(error.message);
      return {
        ok: true, summary: `«${before.name}» — ${args.done ? "выполнено" : "отметка снята"} за ${date}`, data: { id: before.id, date, done: args.done, total_done: next.length },
        card: { kind: "habit", screen: "habits", title: before.name, subtitle: `${args.done ? "Выполнено" : "Отметка снята"} · ${date}` },
        undo: [{ op: "update", table: "habits", id: before.id, values: { completed_dates: current, completed: before.completed } }],
      };
    },
  }),
  defineTool({
    name: "delete_habits",
    title: "Удаляю привычки",
    description: "Удаляет привычки, события или напоминания по id. Всегда требует подтверждения пользователя кнопкой.",
    schema: z.object({ habit_ids: zIds }),
    risk: "confirm",
    affected: (a) => a.habit_ids.length,
    preview: (ctx, a) => previewRows(ctx, "habits", a.habit_ids, habitLabel, { kind: "habit", screen: "habits", title: "Удалить привычки" }),
    run: (ctx, a) => deleteRows(ctx, "habits", a.habit_ids, habitLabel, { kind: "habit", screen: "habits", title: "Удалено привычек" }),
  }),
];
