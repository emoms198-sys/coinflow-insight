import { z } from "npm:zod@4";
import { defineTool, deleteRows, fail, previewRows, zDate, zId, zIds, type Tool } from "../registry.ts";
import { addDays } from "../lib/dates.ts";

const short = (text: string, n = 80) => (text.length > n ? `${text.slice(0, n)}…` : text);
const entryLabel = (r: any) => `${r.entry_type === "task" ? (r.completed ? "☑" : "☐") : "📝"} ${short(r.content)}`;
const PALETTE = ["green", "blue", "purple", "orange", "pink", "cyan", "yellow"];

export const diaryTools: Tool[] = [
  defineTool({
    name: "list_diary_entries",
    title: "Читаю дневник и задачи",
    description: "Заметки и задачи дневника с id. Фильтры: тип, выполнено ли, текст, даты.",
    schema: z.object({
      entry_type: z.enum(["note", "task"]).optional(), completed: z.boolean().optional(), search: z.string().max(80).optional(),
      from: zDate.optional(), to: zDate.optional(), limit: z.number().int().min(1).max(50).default(20),
    }),
    risk: "read",
    run: async (ctx, args) => {
      let q = ctx.db.from("diary_entries").select("id,content,entry_type,completed,mood,created_at").order("created_at", { ascending: false }).order("id").limit(args.limit);
      if (args.entry_type) q = q.eq("entry_type", args.entry_type);
      if (args.completed !== undefined) q = q.eq("completed", args.completed);
      if (args.search) q = q.ilike("content", `%${args.search.replace(/[%_\\]/g, "")}%`);
      if (args.from) q = q.gte("created_at", `${args.from}T00:00:00`);
      if (args.to) q = q.lt("created_at", `${addDays(args.to, 1)}T00:00:00`);
      const { data, error } = await q;
      if (error) return fail(error.message);
      return { ok: true, summary: `Записей: ${data.length}`, data: { entries: data.map((r: any) => ({ id: r.id, type: r.entry_type, completed: r.completed, content: short(r.content, 400), date: String(r.created_at).slice(0, 10) })) } };
    },
  }),
  defineTool({
    name: "add_diary_entries",
    title: "Пишу в дневник",
    description: "Создаёт заметки (note) и задачи (task) в дневнике. Задача без времени — это task; дело с точным временем лучше создать через add_habit как разовое напоминание.",
    schema: z.object({ items: z.array(z.object({ content: z.string().min(1).max(4000), entry_type: z.enum(["note", "task"]) })).min(1).max(20) }),
    risk: "write",
    affected: () => 1,
    run: async (ctx, args) => {
      const { data, error } = await ctx.db.from("diary_entries").insert(args.items.map((i) => ({ user_id: ctx.userId, content: i.content, entry_type: i.entry_type, completed: false }))).select("id,content,entry_type,completed");
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Добавлено в дневник: ${data.length}`, data: { saved: data.map((r: any) => ({ id: r.id, type: r.entry_type, content: short(r.content, 200) })) },
        card: { kind: "diary", screen: "diary", title: data.length === 1 ? (data[0].entry_type === "task" ? "Задача создана" : "Заметка создана") : `Добавлено в дневник: ${data.length}`, items: data.map(entryLabel) },
        undo: [{ op: "delete", table: "diary_entries", ids: data.map((r: any) => r.id) }],
      };
    },
  }),
  defineTool({
    name: "update_diary_entry",
    title: "Меняю запись дневника",
    description: "Изменяет текст заметки или задачи либо отмечает задачу выполненной / невыполненной.",
    schema: z.object({ entry_id: zId, content: z.string().min(1).max(4000).optional(), completed: z.boolean().optional() }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: before } = await ctx.db.from("diary_entries").select("*").eq("id", args.entry_id).maybeSingle();
      if (!before) return fail("Запись не найдена");
      const values: Record<string, unknown> = {};
      if (args.content) values.content = args.content;
      if (args.completed !== undefined) values.completed = args.completed;
      if (!Object.keys(values).length) return fail("Не указано, что изменить");
      const { data, error } = await ctx.db.from("diary_entries").update(values).eq("id", args.entry_id).select("*").single();
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Запись изменена: ${short(data.content, 60)}`, data: { id: data.id, completed: data.completed, content: short(data.content, 200) },
        card: { kind: "diary", screen: "diary", title: args.completed !== undefined && !args.content ? (data.completed ? "Задача выполнена" : "Задача снова открыта") : "Запись изменена", items: [entryLabel(data)] },
        undo: [{ op: "update", table: "diary_entries", id: data.id, values: Object.fromEntries(Object.keys(values).map((k) => [k, before[k]])) }],
      };
    },
  }),
  defineTool({
    name: "delete_diary_entries",
    title: "Удаляю записи дневника",
    description: "Удаляет заметки или задачи по id. Всегда требует подтверждения пользователя кнопкой.",
    schema: z.object({ entry_ids: zIds }),
    risk: "confirm",
    affected: (a) => a.entry_ids.length,
    preview: (ctx, a) => previewRows(ctx, "diary_entries", a.entry_ids, entryLabel, { kind: "diary", screen: "diary", title: "Удалить записи" }),
    run: (ctx, a) => deleteRows(ctx, "diary_entries", a.entry_ids, entryLabel, { kind: "diary", screen: "diary", title: "Удалено записей" }),
  }),

  defineTool({
    name: "list_mind_maps",
    title: "Смотрю Mind Map",
    description: "Список карт Mind Map пользователя. С map_id возвращает все узлы карты с id и связями.",
    schema: z.object({ map_id: zId.optional().describe("id заметки, к которой привязана карта") }),
    risk: "read",
    run: async (ctx, args) => {
      if (args.map_id) {
        const { data, error } = await ctx.db.from("mind_map_nodes").select("id,parent_id,title,is_root").eq("note_id", args.map_id).limit(500);
        if (error) return fail(error.message);
        return { ok: true, summary: `Узлов: ${data.length}`, data: { map_id: args.map_id, nodes: data } };
      }
      const { data, error } = await ctx.db.from("mind_map_nodes").select("id,note_id,title,created_at").eq("is_root", true).order("created_at", { ascending: false }).limit(50);
      if (error) return fail(error.message);
      return { ok: true, summary: `Карт: ${data.length}`, data: { maps: data.map((r: any) => ({ map_id: r.note_id, root_node_id: r.id, title: r.title, date: String(r.created_at).slice(0, 10) })) } };
    },
  }),
  defineTool({
    name: "create_mind_map",
    title: "Строю Mind Map",
    description: "Создаёт в дневнике заметку с картой Mind Map: центральная тема, ветки и подпункты. Открывается в разделе «Дневник».",
    schema: z.object({
      title: z.string().min(1).max(120),
      branches: z.array(z.object({ title: z.string().min(1).max(120), children: z.array(z.string().min(1).max(120)).max(8).default([]) })).min(2).max(10),
    }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: note, error: noteError } = await ctx.db.from("diary_entries").insert({ user_id: ctx.userId, content: args.title, entry_type: "note", completed: false }).select("id").single();
      if (noteError) return fail(noteError.message);
      const rollback = async () => { await ctx.db.from("mind_map_nodes").delete().eq("note_id", note.id); await ctx.db.from("diary_entries").delete().eq("id", note.id); };
      const base = { user_id: ctx.userId, note_id: note.id, description: "" };
      const { data: root, error: rootError } = await ctx.db.from("mind_map_nodes").insert({ ...base, parent_id: null, title: args.title, description: args.title, position_x: 0, position_y: 0, is_root: true, color: "green" }).select("id").single();
      if (rootError) { await rollback(); return fail(rootError.message); }
      const count = args.branches.length;
      const angleOf = (i: number) => (i / count) * Math.PI * 2 - Math.PI / 2;
      const { data: branches, error: branchError } = await ctx.db.from("mind_map_nodes").insert(args.branches.map((b, i) => ({
        ...base, parent_id: root.id, title: b.title, position_x: Math.cos(angleOf(i)) * 280, position_y: Math.sin(angleOf(i)) * 280, is_root: false, color: PALETTE[i % PALETTE.length],
      }))).select("id,title,position_x,position_y");
      if (branchError || branches.length !== count) { await rollback(); return fail(branchError?.message ?? "Ветки не сохранены"); }
      const children: Record<string, unknown>[] = [];
      args.branches.forEach((b, i) => {
        const row = branches.find((r: any) => r.title === b.title && Math.abs(r.position_x - Math.cos(angleOf(i)) * 280) < 0.01) ?? branches[i];
        b.children.forEach((title, j) => {
          const t = b.children.length === 1 ? 0 : j / (b.children.length - 1) - 0.5;
          const angle = angleOf(i) + t * (Math.PI / 2);
          children.push({ ...base, parent_id: row.id, title, position_x: row.position_x + Math.cos(angle) * 170, position_y: row.position_y + Math.sin(angle) * 170, is_root: false, color: PALETTE[i % PALETTE.length] });
        });
      });
      if (children.length) {
        const { error } = await ctx.db.from("mind_map_nodes").insert(children);
        if (error) { await rollback(); return fail(error.message); }
      }
      const { data: nodes } = await ctx.db.from("mind_map_nodes").select("id").eq("note_id", note.id);
      return {
        ok: true, summary: `Mind Map «${args.title}» создана`, data: { map_id: note.id, nodes: nodes?.length ?? 0 },
        card: { kind: "mindmap", screen: "diary", title: `Mind Map «${args.title}»`, subtitle: `${count} веток, ${children.length} подпунктов`, items: args.branches.map((b) => b.title).slice(0, 8) },
        undo: [{ op: "delete", table: "diary_entries", ids: [note.id] }, { op: "delete", table: "mind_map_nodes", ids: (nodes ?? []).map((n: any) => n.id) }],
      };
    },
  }),
  defineTool({
    name: "add_mind_map_node",
    title: "Добавляю узел Mind Map",
    description: "Добавляет узел к существующему узлу карты (parent_node_id из list_mind_maps).",
    schema: z.object({ parent_node_id: zId, title: z.string().min(1).max(120) }),
    risk: "write",
    run: async (ctx, args) => {
      const { data: parent } = await ctx.db.from("mind_map_nodes").select("*").eq("id", args.parent_node_id).maybeSingle();
      if (!parent) return fail("Узел не найден");
      const { count } = await ctx.db.from("mind_map_nodes").select("id", { count: "exact", head: true }).eq("parent_id", parent.id);
      const angle = Math.atan2(parent.position_y, parent.position_x || 1) + ((count ?? 0) - 1) * 0.5;
      const { data, error } = await ctx.db.from("mind_map_nodes").insert({
        user_id: ctx.userId, note_id: parent.note_id, parent_id: parent.id, title: args.title, description: "",
        position_x: parent.position_x + Math.cos(angle) * 170, position_y: parent.position_y + Math.sin(angle) * 170, is_root: false, color: parent.color,
      }).select("id").single();
      if (error) return fail(error.message);
      return {
        ok: true, summary: `Узел «${args.title}» добавлен`, data: { node_id: data.id, map_id: parent.note_id },
        card: { kind: "mindmap", screen: "diary", title: `Узел «${args.title}»`, subtitle: `Добавлен к «${parent.title}»` },
        undo: [{ op: "delete", table: "mind_map_nodes", ids: [data.id] }],
      };
    },
  }),
  defineTool({
    name: "delete_mind_map",
    title: "Удаляю Mind Map",
    description: "Удаляет карту Mind Map целиком вместе с её заметкой. Всегда требует подтверждения пользователя кнопкой.",
    schema: z.object({ map_id: zId }),
    risk: "confirm",
    preview: async (ctx, a) => {
      const { data } = await ctx.db.from("mind_map_nodes").select("title,is_root").eq("note_id", a.map_id);
      const root = (data ?? []).find((n: any) => n.is_root);
      return { summary: `Удалить Mind Map «${root?.title ?? ""}»`, card: { kind: "mindmap", screen: "diary", title: `Удалить Mind Map «${root?.title ?? ""}»`, subtitle: `Узлов: ${data?.length ?? 0}` } };
    },
    run: async (ctx, a) => {
      const [{ data: nodes }, { data: note }] = await Promise.all([
        ctx.db.from("mind_map_nodes").select("*").eq("note_id", a.map_id),
        ctx.db.from("diary_entries").select("*").eq("id", a.map_id).maybeSingle(),
      ]);
      if (!nodes?.length) return fail("Карта не найдена");
      const { error } = await ctx.db.from("mind_map_nodes").delete().eq("note_id", a.map_id);
      if (error) return fail(error.message);
      if (note) await ctx.db.from("diary_entries").delete().eq("id", a.map_id);
      const root = nodes.find((n: any) => n.is_root);
      return {
        ok: true, summary: `Mind Map «${root?.title ?? ""}» удалена`, data: { deleted_nodes: nodes.length },
        card: { kind: "mindmap", screen: "diary", title: `Mind Map «${root?.title ?? ""}» удалена`, subtitle: `Узлов: ${nodes.length}` },
        undo: [{ op: "insert", table: "mind_map_nodes", rows: nodes }, ...(note ? [{ op: "insert" as const, table: "diary_entries", rows: [note] }] : [])],
      };
    },
  }),
];
