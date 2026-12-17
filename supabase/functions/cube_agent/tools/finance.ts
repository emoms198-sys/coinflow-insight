import { z } from "npm:zod@4";
import { defineTool, deleteRows, fail, fmtMoney, previewRows, zDate, zId, zIds, zMoney, zTime, type Tool } from "../registry.ts";
import { addDays, daysBetween } from "../lib/dates.ts";
import { dailyNeeded, debtRemaining, summarize, toInt } from "../lib/finance.ts";

const CATEGORIES = ["salary", "freelance", "food", "transport", "entertainment", "shopping", "bills", "health", "education", "other"] as const;
const CURRENCIES = ["$", "₽", "€", "£", "¥", "SM"] as const;
const zCategory = z.enum(CATEGORIES).describe("salary зарплата, freelance подработка, food еда и напитки, transport транспорт и бензин, entertainment развлечения, shopping покупки и одежда, bills счета, health здоровье, education образование, other другое");
const zCurrency = z.enum(CURRENCIES);

const txView = (r: any) => ({
  id: r.id, type: r.type, category: r.category, amount: toInt(r.amount), currency: r.currency,
  description: r.description || "", date: String(r.created_at).slice(0, 10), time: String(r.created_at).slice(11, 16),
});
const txLabel = (r: any) => `${r.type === "income" ? "+" : "−"}${fmtMoney(toInt(r.amount), r.currency)} · ${r.description || r.category} · ${String(r.created_at).slice(0, 10)}`;

async function fetchTransactions(ctx: any, from: string, to: string) {
  const rows: any[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const { data, error } = await ctx.db.from("transactions").select("id,type,category,amount,currency,description,created_at")
      .gte("created_at", `${from}T00:00:00`).lt("created_at", `${addDays(to, 1)}T00:00:00`)
      .order("created_at", { ascending: false }).order("id").range(offset, offset + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

export const financeTools: Tool[] = [
  defineTool({
    name: "get_finance_summary",
    title: "Считаю финансы",
    description: "Точные суммы доходов, расходов и остатка за период по каждой валюте и категории, плюс долги и цели. Все суммы посчитаны программно — используй их как есть, не пересчитывай. По умолчанию текущий месяц.",
    schema: z.object({ from: zDate.optional(), to: zDate.optional() }),
    risk: "read",
    run: async (ctx, args) => {
      const from = args.from ?? `${ctx.today.slice(0, 7)}-01`;
      const to = args.to ?? ctx.today;
      if (from > to) return fail("Начало периода позже конца");
      const [txs, debts, goals] = await Promise.all([
        fetchTransactions(ctx, from, to),
        ctx.db.from("debts").select("id,name,amount,total_amount,paid_amount,deadline"),
        ctx.db.from("goals").select("id,name,target_amount,current_amount,deadline"),
      ]);
      const debtRows = (debts.data ?? []).map((d: any) => {
        const remaining = debtRemaining(d);
        const daysLeft = d.deadline ? daysBetween(ctx.today, d.deadline) : null;
        return { id: d.id, name: d.name, remaining, deadline: d.deadline, days_left: daysLeft, daily_needed: dailyNeeded(remaining, daysLeft) };
      });
      return {
        ok: true, summary: `Сводка за ${from} — ${to}`,
        data: {
          period: { from, to }, by_currency: summarize(txs), transactions: txs.length,
          debts: debtRows, total_debt: debtRows.reduce((s: number, d: any) => s + d.remaining, 0),
          goals: (goals.data ?? []).map((g: any) => ({ id: g.id, name: g.name, target: toInt(g.target_amount), saved: toInt(g.current_amount), remaining: Math.max(0, toInt(g.target_amount) - toInt(g.current_amount)), deadline: g.deadline })),
        },
      };
    },
  }),
  defineTool({
    name: "list_transactions",
    title: "Ищу операции",
    description: "Список доходов и расходов с id. Нужен перед изменением или удалением операции и для поиска по описанию, категории и датам.",
    schema: z.object({
      from: zDate.optional(), to: zDate.optional(), type: z.enum(["income", "expense"]).optional(),
      category: zCategory.optional(), search: z.string().max(80).optional(), limit: z.number().int().min(1).max(100).default(30),
    }),
    risk: "read",
    run: async (ctx, args) => {
      let q = ctx.db.from("transactions").select("id,type,category,amount,currency,description,created_at").order("created_at", { ascending: false }).order("id").limit(args.limit);
      if (args.from) q = q.gte("created_at", `${args.from}T00:00:00`);
      if (args.to) q = q.lt("created_at", `${addDays(args.to, 1)}T00:00:00`);
      if (args.type) q = q.eq("type", args.type);
      if (args.category) q = q.eq("category", args.category);
      if (args.search) q = q.ilike("description", `%${args.search.replace(/[%_\\]/g, "")}%`);
      const { data, error } = await q;
      if (error) return fail(error.message);
      return { ok: true, summary: `Найдено операций: ${data.length}`, data: { transactions: data.map(txView) } };
    },
  }),
  defineTool({
    name: "add_transactions",
    title: "Записываю операции",
    description: "Создаёт один или несколько доходов и расходов одной неделимой записью. Одно сообщение пользователя — один вызов со всеми операциями. Сумма — положительное целое число. Не вызывай, если сумма названа неоднозначно: сначала уточни у пользователя.",
    schema: z.object({
      items: z.array(z.object({
        type: z.enum(["income", "expense"]), amount: zMoney, category: zCategory,
        description: z.string().min(1).max(200), date: zDate.optional(), time: zTime.optional(), currency: zCurrency.optional(),
      })).min(1).max(30),
    }),
    risk: "write",
    affected: () => 1,
    run: async (ctx, args) => {
      const rows = args.items.map((item) => ({
        user_id: ctx.userId, type: item.type, category: item.category, amount: Math.round(item.amount),
        description: item.description, currency: item.currency ?? ctx.currency,
        created_at: `${item.date ?? ctx.today}T${item.time ?? ctx.time}:00`,
      }));
      const { data, error } = await ctx.db.from("transactions").insert(rows).select("id,type,category,amount,currency,description,created_at");
      if (error) return fail(error.message);
      if (data.length !== rows.length) return fail("Сохранены не все операции");
      return {
        ok: true, summary: `Записано операций: ${data.length}`,
        data: { saved: data.map(txView), totals: summarize(data) },
        card: { kind: "transaction", screen: "dashboard", title: data.length === 1 ? "Операция записана" : `Записано операций: ${data.length}`, items: data.map(txLabel) },
        undo: [{ op: "delete", table: "transactions", ids: data.map((r: any) => r.id) }],
      };
    },
  }),
  defineTool({
    name: "update_transaction",
    title: "Меняю операцию",
    description: "Изменяет существующую операцию по id (из list_transactions или из прошлых действий).",
    schema: z.object({
      transaction_id: zId, type: z.enum(["income", "expense"]).optional(), amount: zMoney.optional(), category: zCategory.optional(),
      description: z.string().min(1).max(200).optional(), date: zDate.optional(), time: zTime.optional(), currency: zCurrency.optional(),
    }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("transactions").select("*").eq("id", args.transaction_id).maybeSingle();
      if (!before) return fail("Операция не найдена");
      const values: Record<string, unknown> = {};
      if (args.type) values.type = args.type;
      if (args.amount !== undefined) values.amount = Math.round(args.amount);
      if (args.category) values.category = args.category;
      if (args.description) values.description = args.description;
      if (args.currency) values.currency = args.currency;
      if (args.date || args.time) values.created_at = `${args.date ?? String(before.created_at).slice(0, 10)}T${args.time ?? String(before.created_at).slice(11, 16)}:00`;
      if (!Object.keys(values).length) return fail("Не указано, что изменить");
      const { data, error } = await ctx.db.from("transactions").update(values).eq("id", args.transaction_id).select("*").single();
      if (error) return fail(error.message);
      const previous = Object.fromEntries(Object.keys(values).map((k) => [k, before[k]]));
      return {
        ok: true, summary: "Операция изменена", data: { before: txView(before), after: txView(data) },
        card: { kind: "transaction", screen: "dashboard", title: "Операция изменена", items: [`Было: ${txLabel(before)}`, `Стало: ${txLabel(data)}`] },
        undo: [{ op: "update", table: "transactions", id: args.transaction_id, values: previous }],
      };
    },
  }),
  defineTool({
    name: "delete_transactions",
    title: "Удаляю операции",
    description: "Удаляет операции по id. Всегда требует подтверждения пользователя кнопкой.",
    schema: z.object({ transaction_ids: zIds }),
    risk: "confirm",
    affected: (a) => a.transaction_ids.length,
    preview: (ctx, a) => previewRows(ctx, "transactions", a.transaction_ids, txLabel, { kind: "transaction", screen: "dashboard", title: "Удалить операции" }),
    run: (ctx, a) => deleteRows(ctx, "transactions", a.transaction_ids, txLabel, { kind: "transaction", screen: "dashboard", title: "Удалено операций" }),
  }),

  defineTool({
    name: "list_debts",
    title: "Смотрю долги",
    description: "Личные долги пользователя с остатком, сроком и суммой в день для погашения вовремя, а также совместные долги с другими людьми (только чтение).",
    schema: z.object({}),
    risk: "read",
    run: async (ctx) => {
      const [own, shared] = await Promise.all([
        ctx.db.from("debts").select("id,name,amount,total_amount,paid_amount,deadline,interest_rate,created_at").order("created_at"),
        ctx.db.from("shared_debts").select("id,creditor_user_id,amount,paid_amount,description,deadline,status").order("created_at"),
      ]);
      if (own.error) return fail(own.error.message);
      return {
        ok: true, summary: `Долгов: ${own.data.length}`,
        data: {
          debts: own.data.map((d: any) => {
            const remaining = debtRemaining(d);
            const daysLeft = d.deadline ? daysBetween(ctx.today, d.deadline) : null;
            return { id: d.id, name: d.name, total: toInt(d.total_amount) || toInt(d.amount), paid: toInt(d.paid_amount), remaining, deadline: d.deadline, days_left: daysLeft, daily_needed: dailyNeeded(remaining, daysLeft) };
          }),
          shared_debts: (shared.data ?? []).map((d: any) => ({ id: d.id, role: d.creditor_user_id === ctx.userId ? "мне должны" : "я должен", amount: toInt(d.amount), paid: toInt(d.paid_amount), description: d.description, deadline: d.deadline, status: d.status })),
        },
      };
    },
  }),
  defineTool({
    name: "add_debt",
    title: "Создаю долг",
    description: "Создаёт долг пользователя (деньги, которые он должен вернуть) с необязательным сроком возврата. Полученные в долг деньги не являются доходом: не добавляй их операцией, если пользователь прямо не попросил.",
    schema: z.object({ name: z.string().min(1).max(120), amount: zMoney, deadline: zDate.optional() }),
    risk: "write",
    run: async (ctx, args) => {
      const amount = Math.round(args.amount);
      const { data, error } = await ctx.db.from("debts").insert({ user_id: ctx.userId, name: args.name, amount, total_amount: amount, paid_amount: 0, deadline: args.deadline ?? null }).select("*").single();
      if (error) return fail(error.message);
      const daysLeft = data.deadline ? daysBetween(ctx.today, data.deadline) : null;
      return {
        ok: true, summary: `Долг «${data.name}» создан`,
        data: { id: data.id, name: data.name, amount, deadline: data.deadline, days_left: daysLeft, daily_needed: dailyNeeded(amount, daysLeft) },
        card: { kind: "debt", screen: "dashboard", title: `Долг «${data.name}»`, subtitle: `${fmtMoney(amount)}${data.deadline ? ` · вернуть до ${data.deadline}` : ""}` },
        undo: [{ op: "delete", table: "debts", ids: [data.id] }],
      };
    },
  }),
  defineTool({
    name: "update_debt",
    title: "Меняю долг",
    description: "Изменяет название, полную сумму или срок долга по id.",
    schema: z.object({ debt_id: zId, name: z.string().min(1).max(120).optional(), total_amount: zMoney.optional(), deadline: zDate.nullable().optional() }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("debts").select("*").eq("id", args.debt_id).maybeSingle();
      if (!before) return fail("Долг не найден");
      const values: Record<string, unknown> = {};
      if (args.name) values.name = args.name;
      if (args.total_amount !== undefined) { values.total_amount = Math.round(args.total_amount); values.amount = Math.round(args.total_amount); }
      if (args.deadline !== undefined) values.deadline = args.deadline;
      if (!Object.keys(values).length) return fail("Не указано, что изменить");
      const { data, error } = await ctx.db.from("debts").update(values).eq("id", args.debt_id).select("*").single();
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Долг «${data.name}» изменён`, data: { id: data.id, name: data.name, total: toInt(data.total_amount), remaining: debtRemaining(data), deadline: data.deadline },
        card: { kind: "debt", screen: "dashboard", title: `Долг «${data.name}» изменён`, subtitle: `${fmtMoney(toInt(data.total_amount))}${data.deadline ? ` · до ${data.deadline}` : ""}` },
        undo: [{ op: "update", table: "debts", id: data.id, values: Object.fromEntries(Object.keys(values).map((k) => [k, before[k]])) }],
      };
    },
  }),
  defineTool({
    name: "pay_debt",
    title: "Вношу платёж по долгу",
    description: "Отмечает погашение части личного долга. Сумма не может превысить остаток.",
    schema: z.object({ debt_id: zId, amount: zMoney }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("debts").select("*").eq("id", args.debt_id).maybeSingle();
      if (!before) return fail("Долг не найден");
      const total = toInt(before.total_amount) || toInt(before.amount);
      const paid = Math.min(total, toInt(before.paid_amount) + Math.round(args.amount));
      const { data, error } = await ctx.db.from("debts").update({ paid_amount: paid }).eq("id", args.debt_id).eq("paid_amount", before.paid_amount).select("*");
      if (error) return fail(error.message);
      if (!data?.length) return fail("Долг изменился во время операции, платёж не внесён");
      return {
        ok: true, summary: `Платёж по долгу «${before.name}»`, data: { id: before.id, paid, remaining: total - paid, applied: paid - toInt(before.paid_amount) },
        card: { kind: "debt", screen: "dashboard", title: `Платёж по долгу «${before.name}»`, subtitle: `Внесено ${fmtMoney(paid - toInt(before.paid_amount))} · остаток ${fmtMoney(total - paid)}` },
        undo: [{ op: "update", table: "debts", id: before.id, values: { paid_amount: before.paid_amount } }],
      };
    },
  }),
  defineTool({
    name: "delete_debts",
    title: "Удаляю долги",
    description: "Удаляет долги по id. Всегда требует подтверждения пользователя кнопкой.",
    schema: z.object({ debt_ids: zIds }),
    risk: "confirm",
    affected: (a) => a.debt_ids.length,
    preview: (ctx, a) => previewRows(ctx, "debts", a.debt_ids, (r) => `${r.name} · ${fmtMoney(debtRemaining(r))}`, { kind: "debt", screen: "dashboard", title: "Удалить долги" }),
    run: (ctx, a) => deleteRows(ctx, "debts", a.debt_ids, (r) => `${r.name} · ${fmtMoney(debtRemaining(r))}`, { kind: "debt", screen: "dashboard", title: "Удалено долгов" }),
  }),

  defineTool({
    name: "list_goals",
    title: "Смотрю цели",
    description: "Финансовые цели и накопления с прогрессом, сроком и суммой в день.",
    schema: z.object({}),
    risk: "read",
    run: async (ctx) => {
      const { data, error } = await ctx.db.from("goals").select("id,name,target_amount,current_amount,deadline,is_completed").order("created_at");
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Целей: ${data.length}`,
        data: { goals: data.map((g: any) => {
          const target = toInt(g.target_amount), saved = toInt(g.current_amount);
          const daysLeft = g.deadline ? daysBetween(ctx.today, g.deadline) : null;
          return { id: g.id, name: g.name, target, saved, remaining: Math.max(0, target - saved), percent: target ? Math.min(100, Math.round((saved / target) * 100)) : 0, deadline: g.deadline, days_left: daysLeft, daily_needed: dailyNeeded(Math.max(0, target - saved), daysLeft) };
        }) },
      };
    },
  }),
  defineTool({
    name: "add_goal",
    title: "Создаю цель",
    description: "Создаёт финансовую цель накопления с суммой и необязательным сроком.",
    schema: z.object({ name: z.string().min(1).max(120), target_amount: zMoney, deadline: zDate.optional() }),
    risk: "write",
    run: async (ctx, args) => {
      const { data, error } = await ctx.db.from("goals").insert({ user_id: ctx.userId, name: args.name, target_amount: Math.round(args.target_amount), current_amount: 0, deadline: args.deadline ?? null }).select("*").single();
      if (error) return fail(error.message);
      const daysLeft = data.deadline ? daysBetween(ctx.today, data.deadline) : null;
      return {
        ok: true, summary: `Цель «${data.name}» создана`, data: { id: data.id, name: data.name, target: toInt(data.target_amount), deadline: data.deadline, daily_needed: dailyNeeded(toInt(data.target_amount), daysLeft) },
        card: { kind: "goal", screen: "dashboard", title: `Цель «${data.name}»`, subtitle: `${fmtMoney(toInt(data.target_amount))}${data.deadline ? ` · до ${data.deadline}` : ""}` },
        undo: [{ op: "delete", table: "goals", ids: [data.id] }],
      };
    },
  }),
  defineTool({
    name: "update_goal",
    title: "Меняю цель",
    description: "Изменяет название, сумму или срок цели по id.",
    schema: z.object({ goal_id: zId, name: z.string().min(1).max(120).optional(), target_amount: zMoney.optional(), deadline: zDate.nullable().optional() }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("goals").select("*").eq("id", args.goal_id).maybeSingle();
      if (!before) return fail("Цель не найдена");
      const values: Record<string, unknown> = {};
      if (args.name) values.name = args.name;
      if (args.target_amount !== undefined) values.target_amount = Math.round(args.target_amount);
      if (args.deadline !== undefined) values.deadline = args.deadline;
      if (!Object.keys(values).length) return fail("Не указано, что изменить");
      const { data, error } = await ctx.db.from("goals").update(values).eq("id", args.goal_id).select("*").single();
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Цель «${data.name}» изменена`, data: { id: data.id, name: data.name, target: toInt(data.target_amount), saved: toInt(data.current_amount), deadline: data.deadline },
        card: { kind: "goal", screen: "dashboard", title: `Цель «${data.name}» изменена`, subtitle: `${fmtMoney(toInt(data.target_amount))}${data.deadline ? ` · до ${data.deadline}` : ""}` },
        undo: [{ op: "update", table: "goals", id: data.id, values: Object.fromEntries(Object.keys(values).map((k) => [k, before[k]])) }],
      };
    },
  }),
  defineTool({
    name: "contribute_to_goal",
    title: "Пополняю цель",
    description: "Добавляет сумму к накоплениям цели. Не больше, чем осталось до цели.",
    schema: z.object({ goal_id: zId, amount: zMoney }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("goals").select("*").eq("id", args.goal_id).maybeSingle();
      if (!before) return fail("Цель не найдена");
      const target = toInt(before.target_amount);
      const saved = Math.min(target, toInt(before.current_amount) + Math.round(args.amount));
      const { data, error } = await ctx.db.from("goals").update({ current_amount: saved }).eq("id", args.goal_id).eq("current_amount", before.current_amount).select("id");
      if (error) return fail(error.message);
      if (!data?.length) return fail("Цель изменилась во время операции, пополнение не внесено");
      return {
        ok: true, summary: `Пополнение цели «${before.name}»`, data: { id: before.id, saved, remaining: target - saved, applied: saved - toInt(before.current_amount) },
        card: { kind: "goal", screen: "dashboard", title: `Пополнение цели «${before.name}»`, subtitle: `+${fmtMoney(saved - toInt(before.current_amount))} · накоплено ${fmtMoney(saved)} из ${fmtMoney(target)}` },
        undo: [{ op: "update", table: "goals", id: before.id, values: { current_amount: before.current_amount } }],
      };
    },
  }),
  defineTool({
    name: "delete_goals",
    title: "Удаляю цели",
    description: "Удаляет цели по id. Всегда требует подтверждения пользователя кнопкой.",
    schema: z.object({ goal_ids: zIds }),
    risk: "confirm",
    affected: (a) => a.goal_ids.length,
    preview: (ctx, a) => previewRows(ctx, "goals", a.goal_ids, (r) => `${r.name} · ${fmtMoney(toInt(r.target_amount))}`, { kind: "goal", screen: "dashboard", title: "Удалить цели" }),
    run: (ctx, a) => deleteRows(ctx, "goals", a.goal_ids, (r) => `${r.name} · ${fmtMoney(toInt(r.target_amount))}`, { kind: "goal", screen: "dashboard", title: "Удалено целей" }),
  }),
];
