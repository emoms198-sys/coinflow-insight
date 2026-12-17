// Cube AI Tool Registry: every way the assistant can read or change Cube goes through a tool defined here.
// Tools run with the signed-in user's own database access (RLS), never with admin rights.
import { z } from "npm:zod@4";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import type { Risk } from "./lib/policy.ts";

export type Screen = "dashboard" | "habits" | "diary" | "english" | "chats" | "ai_chat";

export interface Card {
  kind: string;
  screen: Screen;
  title: string;
  subtitle?: string;
  items?: string[];
}

export type UndoOp =
  | { op: "delete"; table: string; ids: string[] }
  | { op: "update"; table: string; id: string; values: Record<string, unknown> }
  | { op: "insert"; table: string; rows: Record<string, unknown>[] };

export type ClientDirective =
  | { type: "open_screen"; screen: Screen }
  | { type: "set_theme"; value: string }
  | { type: "set_language"; value: string }
  | { type: "set_currency"; value: string };

export interface ToolResult {
  ok: boolean;
  /** One line for the journal and the action card. */
  summary: string;
  /** Structured data returned to the model. */
  data?: unknown;
  card?: Card;
  undo?: UndoOp[];
  client?: ClientDirective[];
}

export interface ToolContext {
  db: SupabaseClient;
  userId: string;
  tz: string;
  today: string;
  time: string;
  now: Date;
  currency: string;
  memoryEnabled: boolean;
  telegramConnected: boolean;
}

export interface Tool<S extends z.ZodType = z.ZodType> {
  name: string;
  /** Short Russian label shown in the progress steps. */
  title: string;
  description: string;
  schema: S;
  risk: Risk;
  /** How many records the call touches; large counts need confirmation. */
  affected?: (args: z.infer<S>) => number;
  /** Describes what a pending action will do, shown on the confirmation card. */
  preview?: (ctx: ToolContext, args: z.infer<S>) => Promise<{ summary: string; card?: Card }>;
  run: (ctx: ToolContext, args: z.infer<S>) => Promise<ToolResult>;
}

export function defineTool<S extends z.ZodType>(tool: Tool<S>): Tool<S> {
  return tool;
}

export const fail = (summary: string): ToolResult => ({ ok: false, summary });

/** Tables an undo may touch. Access is still limited to the user's own rows by RLS. */
const UNDO_TABLES = new Set(["transactions", "debts", "goals", "habits", "diary_entries", "mind_map_nodes", "words", "ai_memory", "profiles", "english_daily_lessons"]);

export async function applyUndo(db: SupabaseClient, ops: UndoOp[]): Promise<string | null> {
  for (const op of [...ops].reverse()) {
    if (!UNDO_TABLES.has(op.table)) return `Таблица ${op.table} не поддерживает отмену`;
    if (op.op === "delete") {
      const { error } = await db.from(op.table).delete().in("id", op.ids);
      if (error) return error.message;
    } else if (op.op === "update") {
      const { data, error } = await db.from(op.table).update(op.values).eq("id", op.id).select("id");
      if (error) return error.message;
      if (!data?.length) return "Запись уже удалена, вернуть прежние значения нельзя";
    } else {
      const { error } = await db.from(op.table).insert(op.rows);
      if (error) return error.message;
    }
  }
  return null;
}

/** Drops validation detail the model does not need (long regexes, formats): arguments are re-validated by zod anyway. */
function slim(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(slim);
  if (!node || typeof node !== "object") return node;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === "pattern" || key === "format" || key === "additionalProperties" || key === "maxLength" || key === "minLength") continue;
    out[key] = slim(value);
  }
  return out;
}

export function toolSpecs(tools: Tool[]) {
  return tools.map((tool) => {
    const schema = slim(z.toJSONSchema(tool.schema)) as Record<string, unknown>;
    delete schema.$schema;
    return { name: tool.name, description: tool.description, input_schema: schema };
  });
}

// Shared argument shapes.
export const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Дата в формате ГГГГ-ММ-ДД").describe("ГГГГ-ММ-ДД");
export const zTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Время в формате ЧЧ:ММ").describe("ЧЧ:ММ");
export const zId = z.string().uuid();
export const zMoney = z.number().positive().max(1_000_000_000_000);
export const zIds = z.array(zId).min(1).max(50);

export const fmtMoney = (amount: number, currency = "") => `${Math.round(amount).toLocaleString("ru-RU")}${currency ? " " + currency : ""}`;

/** Loads the user's rows by id, deletes them and returns an undo that restores them. */
export async function deleteRows(ctx: ToolContext, table: string, ids: string[], label: (row: any) => string, card: Omit<Card, "items" | "title"> & { title: string }): Promise<ToolResult> {
  const { data: rows, error } = await ctx.db.from(table).select("*").in("id", ids);
  if (error) return fail(error.message);
  if (!rows?.length) return fail("Записи не найдены");
  const { error: delError } = await ctx.db.from(table).delete().in("id", rows.map((r: any) => r.id));
  if (delError) return fail(delError.message);
  return {
    ok: true,
    summary: `${card.title}: ${rows.length}`,
    data: { deleted: rows.length, missing: ids.length - rows.length },
    card: { ...card, items: rows.map(label).slice(0, 8) },
    undo: [{ op: "insert", table, rows }],
  };
}

export async function previewRows(ctx: ToolContext, table: string, ids: string[], label: (row: any) => string, card: Omit<Card, "items">): Promise<{ summary: string; card?: Card }> {
  const { data: rows } = await ctx.db.from(table).select("*").in("id", ids);
  const items = (rows ?? []).map(label).slice(0, 8);
  return { summary: `${card.title}: ${rows?.length ?? 0}`, card: { ...card, items } };
}
