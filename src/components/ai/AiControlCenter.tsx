import { useCallback, useEffect, useState } from "react";
import { Check, Loader2, Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { AgentError, fetchStatus, undoAction, type AgentStatus, type UsageRow } from "@/lib/ai/agent";

export interface AiSettings { memory_enabled: boolean; auto_execute: boolean; proactive_hints: boolean; server_transcription: boolean }
export const DEFAULT_AI_SETTINGS: AiSettings = { memory_enabled: true, auto_execute: true, proactive_hints: true, server_transcription: true };

interface MemoryRow { id: string; kind: string; content: string; updated_at: string }
interface JournalRow { id: string; tool: string; status: string; summary: string; created_at: string; undo: unknown }

const KIND: Record<string, string> = { preference: "Предпочтение", goal: "Цель", schedule: "График", instruction: "Инструкция", fact: "Факт", date: "Дата" };
const STATUS: Record<string, string> = { done: "Выполнено", failed: "Не выполнено", pending: "Ждёт подтверждения", running: "Выполняется", rejected: "Отклонено", undone: "Отменено" };
const SENSITIVE = /парол|password|api[\s_-]?key|secret|token|токен|\bcvv\b|\bcvc\b|(?:\d[ -]?){13,19}/i;

interface Props { open: boolean; onOpenChange: (open: boolean) => void; userId: string; settings: AiSettings; onSettings: (settings: AiSettings) => void; onDataChanged: () => void }

/** Where the user sees and controls what the assistant remembers, did and is allowed to do. */
export function AiControlCenter({ open, onOpenChange, userId, settings, onSettings, onDataChanged }: Props) {
  const [memory, setMemory] = useState<MemoryRow[]>([]);
  const [journal, setJournal] = useState<JournalRow[]>([]);
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<{ id: string | null; content: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [limitsDraft, setLimitsDraft] = useState<Record<string, string>>({});
  const [plans, setPlans] = useState<Record<string, Record<string, number>>>({});
  const [adminPlan, setAdminPlan] = useState("free");
  const [budgetDraft, setBudgetDraft] = useState<{ daily_usd: string; monthly_usd: string }>({ daily_usd: "", monthly_usd: "" });

  const load = useCallback(async () => {
    setLoading(true);
    const [memoryResult, journalResult, statusResult] = await Promise.all([
      supabase.from("ai_memory").select("id,kind,content,updated_at").order("updated_at", { ascending: false }).limit(100),
      supabase.from("ai_actions").select("id,tool,status,summary,created_at,undo").order("created_at", { ascending: false }).limit(50),
      fetchStatus().catch(() => null),
    ]);
    setMemory((memoryResult.data ?? []) as MemoryRow[]);
    setJournal((journalResult.data ?? []) as JournalRow[]);
    setStatus(statusResult);
    if (statusResult) {
      setLimitsDraft(Object.fromEntries(Object.entries(statusResult.limits).map(([k, v]) => [k, String(v)])));
      setAdminPlan(statusResult.plan);
      if (statusResult.is_admin) {
        const { data: planRows } = await supabase.from("ai_plan_limits").select("plan,per_minute,per_day,max_concurrent,max_model_calls,max_tool_calls,voice_per_day").order("plan");
        setPlans(Object.fromEntries((planRows ?? []).map(({ plan, ...limits }) => [plan, limits])));
      }
      if (statusResult.budget) setBudgetDraft({ daily_usd: String(statusResult.budget.daily_usd), monthly_usd: String(statusResult.budget.monthly_usd) });
    }
    setLoading(false);
  }, []);

  useEffect(() => { if (open) void load(); }, [open, load]);

  const saveSettings = async (patch: Partial<AiSettings>) => {
    const next = { ...settings, ...patch };
    onSettings(next);
    const { error } = await supabase.from("ai_settings").upsert({ user_id: userId, ...next, updated_at: new Date().toISOString() });
    if (error) { onSettings(settings); toast({ title: "Не удалось сохранить настройку", description: error.message, variant: "destructive" }); }
  };

  const saveMemory = async () => {
    if (!editing) return;
    const content = editing.content.trim();
    if (content.length < 3) { toast({ title: "Слишком короткая запись", variant: "destructive" }); return; }
    if (SENSITIVE.test(content)) { toast({ title: "Пароли, ключи и номера карт в память не сохраняются", variant: "destructive" }); return; }
    const result = editing.id
      ? await supabase.from("ai_memory").update({ content, updated_at: new Date().toISOString() }).eq("id", editing.id)
      : await supabase.from("ai_memory").insert({ user_id: userId, content, kind: "instruction" });
    if (result.error) { toast({ title: "Не удалось сохранить", description: result.error.message, variant: "destructive" }); return; }
    setEditing(null);
    void load();
  };

  const removeMemory = async (id: string) => {
    const { error } = await supabase.from("ai_memory").delete().eq("id", id);
    if (error) toast({ title: "Не удалось удалить", description: error.message, variant: "destructive" });
    else setMemory((rows) => rows.filter((row) => row.id !== id));
  };

  const clearMemory = async () => {
    const { error } = await supabase.from("ai_memory").delete().eq("user_id", userId);
    setConfirmClear(false);
    if (error) toast({ title: "Не удалось очистить память", description: error.message, variant: "destructive" });
    else { setMemory([]); toast({ title: "Память очищена" }); }
  };

  const undo = async (id: string) => {
    setUndoing(id);
    try { await undoAction(id); toast({ title: "Действие отменено" }); onDataChanged(); await load(); }
    catch (e) { toast({ title: "Не удалось отменить", description: e instanceof AgentError ? e.message : undefined, variant: "destructive" }); }
    finally { setUndoing(null); }
  };

  const saveAdmin = async () => {
    if (!status) return;
    const limits = Object.fromEntries(Object.entries(limitsDraft).map(([k, v]) => [k, Math.round(Number(v))]));
    if (Object.values(limits).some((v) => !Number.isFinite(v) || v < 0)) { toast({ title: "Лимиты должны быть числами", variant: "destructive" }); return; }
    const [limitsResult, budgetResult] = await Promise.all([
      supabase.from("ai_plan_limits").update({ ...limits, updated_at: new Date().toISOString() } as never).eq("plan", adminPlan),
      supabase.from("ai_budget").update({ daily_usd: Number(budgetDraft.daily_usd), monthly_usd: Number(budgetDraft.monthly_usd), updated_at: new Date().toISOString() }).eq("id", true),
    ]);
    const error = limitsResult.error ?? budgetResult.error;
    toast(error ? { title: "Не удалось сохранить лимиты", description: error.message, variant: "destructive" } : { title: "Лимиты сохранены" });
    void load();
  };

  const usageLine = (rows: UsageRow[] | undefined, period: "day" | "month") => {
    const row = rows?.find((r) => r.period === period);
    if (!row) return "—";
    return `${row.requests} запр. · ${row.model_calls} обращений к модели · ${(Number(row.input_tokens) + Number(row.output_tokens)).toLocaleString("ru-RU")} токенов · ≈ $${Number(row.cost_usd).toFixed(3)}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[88vh] flex flex-col p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle>Управление ассистентом</DialogTitle>
          <DialogDescription>Память, журнал действий, разрешения и расход запросов.</DialogDescription>
        </DialogHeader>
        <Tabs defaultValue="memory" className="flex-1 min-h-0 flex flex-col">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="memory">Память</TabsTrigger>
            <TabsTrigger value="journal">Журнал</TabsTrigger>
            <TabsTrigger value="settings">Настройки</TabsTrigger>
          </TabsList>

          <TabsContent value="memory" className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
              <div><Label htmlFor="ai-memory-enabled">Память включена</Label><p className="text-xs text-muted-foreground">Когда выключена, ассистент ничего не запоминает и не использует сохранённое.</p></div>
              <Switch id="ai-memory-enabled" checked={settings.memory_enabled} onCheckedChange={(v) => saveSettings({ memory_enabled: v })} />
            </div>
            {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            {!loading && !memory.length && !editing && <p className="text-sm text-muted-foreground">Ассистент пока ничего не запомнил. Скажи ему «запомни…» или добавь запись сам.</p>}
            <ul className="space-y-2">
              {memory.map((row) => (
                <li key={row.id} className="rounded-xl border border-border p-3">
                  {editing?.id === row.id ? (
                    <div className="flex gap-2">
                      <Input value={editing.content} onChange={(e) => setEditing({ id: row.id, content: e.target.value })} maxLength={500} aria-label="Текст записи памяти" />
                      <Button size="icon" onClick={saveMemory} aria-label="Сохранить"><Check size={16} /></Button>
                      <Button size="icon" variant="ghost" onClick={() => setEditing(null)} aria-label="Отмена"><X size={16} /></Button>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0"><p className="text-sm text-foreground break-words">{row.content}</p><p className="text-[11px] text-muted-foreground mt-0.5">{KIND[row.kind] ?? row.kind}</p></div>
                      <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing({ id: row.id, content: row.content })} aria-label="Изменить запись"><Pencil size={14} /></Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => removeMemory(row.id)} aria-label="Удалить запись"><Trash2 size={14} /></Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            {editing && editing.id === null ? (
              <div className="flex gap-2">
                <Input autoFocus value={editing.content} onChange={(e) => setEditing({ id: null, content: e.target.value })} maxLength={500} placeholder="Например: отчёты присылай кратко" aria-label="Новая запись памяти" />
                <Button size="icon" onClick={saveMemory} aria-label="Сохранить"><Check size={16} /></Button>
                <Button size="icon" variant="ghost" onClick={() => setEditing(null)} aria-label="Отмена"><X size={16} /></Button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" onClick={() => setEditing({ id: null, content: "" })}><Plus size={14} />Добавить запись</Button>
                {!!memory.length && (confirmClear
                  ? <><Button variant="destructive" size="sm" onClick={clearMemory}>Удалить всё</Button><Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>Не удалять</Button></>
                  : <Button variant="ghost" size="sm" className="text-destructive" onClick={() => setConfirmClear(true)}>Очистить память</Button>)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="journal" className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
            {loading && <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />}
            {!loading && !journal.length && <p className="text-sm text-muted-foreground">Ассистент ещё ничего не менял.</p>}
            {journal.map((row) => (
              <div key={row.id} className="rounded-xl border border-border p-3 flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground break-words">{row.summary}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{STATUS[row.status] ?? row.status} · {new Date(row.created_at).toLocaleString([], { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</p>
                </div>
                {row.status === "done" && Array.isArray(row.undo) && row.undo.length > 0 && (
                  <Button size="sm" variant="ghost" className="h-8 shrink-0" disabled={undoing === row.id} onClick={() => undo(row.id)}>
                    {undoing === row.id ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}Отменить
                  </Button>
                )}
              </div>
            ))}
          </TabsContent>

          <TabsContent value="settings" className="flex-1 min-h-0 overflow-y-auto space-y-3 pr-1">
            {[
              { key: "auto_execute" as const, title: "Выполнять без вопроса", text: "Обычные обратимые действия выполняются сразу. Удаление, массовые изменения и сообщения другим людям всегда ждут подтверждения." },
              { key: "proactive_hints" as const, title: "Подсказки ассистента", text: "Показывать в чате предупреждения о сроках, росте расходов и пропущенных привычках." },
              { key: "server_transcription" as const, title: "Серверная расшифровка голоса", text: "Запасной способ, когда распознавание на устройстве недоступно. Расходует баланс Lovable AI." },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-3 rounded-xl border border-border p-3">
                <div><Label htmlFor={`ai-${item.key}`}>{item.title}</Label><p className="text-xs text-muted-foreground">{item.text}</p></div>
                <Switch id={`ai-${item.key}`} checked={settings[item.key]} onCheckedChange={(v) => saveSettings({ [item.key]: v })} />
              </div>
            ))}
            {status && (
              <div className="rounded-xl border border-border p-3 space-y-1.5 text-sm" data-testid="ai-usage">
                <p className="font-medium text-foreground">Использование · тариф {status.plan}</p>
                <p className="text-muted-foreground">За сутки: {status.requests_last_24h} из {status.limits.per_day} запросов · до {status.limits.per_minute} в минуту</p>
                <p className="text-xs text-muted-foreground">Сегодня: {usageLine(status.usage, "day")}</p>
                <p className="text-xs text-muted-foreground">За месяц: {usageLine(status.usage, "month")}</p>
              </div>
            )}
            {status?.is_admin && (
              <div className="rounded-xl border border-primary/40 p-3 space-y-3" data-testid="ai-admin">
                <p className="font-medium text-foreground text-sm">Администратор: лимиты тарифов и бюджет</p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Тариф">
                  {Object.keys(plans).map((plan) => (
                    <Button key={plan} size="sm" variant={plan === adminPlan ? "default" : "outline"} className="h-8" aria-pressed={plan === adminPlan}
                      onClick={() => { setAdminPlan(plan); setLimitsDraft(Object.fromEntries(Object.entries(plans[plan]).map(([k, v]) => [k, String(v)]))); }}>
                      {plan}
                    </Button>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">Все пользователи сегодня: {usageLine(status.all_usage, "day")}</p>
                <p className="text-xs text-muted-foreground">Все пользователи за месяц: {usageLine(status.all_usage, "month")}</p>
                <div className="grid grid-cols-2 gap-2">
                  {([["per_minute", "Запросов в минуту"], ["per_day", "Запросов в сутки"], ["max_concurrent", "Одновременно"], ["max_model_calls", "Обращений к модели на запрос"], ["max_tool_calls", "Действий на запрос"], ["voice_per_day", "Расшифровок в сутки"]] as const).map(([key, label]) => (
                    <div key={key}><Label htmlFor={`limit-${key}`} className="text-xs">{label}</Label><Input id={`limit-${key}`} inputMode="numeric" value={limitsDraft[key] ?? ""} onChange={(e) => setLimitsDraft((d) => ({ ...d, [key]: e.target.value }))} /></div>
                  ))}
                  <div><Label htmlFor="budget-day" className="text-xs">Бюджет в день, $</Label><Input id="budget-day" inputMode="decimal" value={budgetDraft.daily_usd} onChange={(e) => setBudgetDraft((d) => ({ ...d, daily_usd: e.target.value }))} /></div>
                  <div><Label htmlFor="budget-month" className="text-xs">Бюджет в месяц, $</Label><Input id="budget-month" inputMode="decimal" value={budgetDraft.monthly_usd} onChange={(e) => setBudgetDraft((d) => ({ ...d, monthly_usd: e.target.value }))} /></div>
                </div>
                <Button size="sm" onClick={saveAdmin}>Сохранить лимиты</Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
