import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useFinance, type AppTheme, type Currency, type Language } from "@/contexts/FinanceContext";
import { AlertTriangle, ArrowUpRight, Bot, BookmarkPlus, Check, Mic, RotateCcw, Send, SlidersHorizontal, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "@/hooks/use-toast";
import { consumeAiChatPrefill } from "@/lib/aiChatBridge";
import {
  AgentError, confirmAction, fetchHints, formatRetry, loadActions, openCubeScreen, sendChat, undoAction,
  type AgentAction, type AgentAlert, type AgentStep, type AiMessage, type ClientDirective, type VoiceMeta,
} from "@/lib/ai/agent";
import { ActionCard } from "@/components/ai/ActionCard";
import { AgentSteps } from "@/components/ai/AgentSteps";
import { VoiceBubble } from "@/components/ai/VoiceBubble";
import { VoiceComposer } from "@/components/ai/VoiceComposer";
import { AiControlCenter, DEFAULT_AI_SETTINGS, type AiSettings } from "@/components/ai/AiControlCenter";

interface PendingRequest { requestId: string; text: string; voice?: VoiceMeta; error?: string; retryAt?: string; canRetry?: boolean; sameId?: boolean }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const AiChat = () => {
  const { t, language, setTheme, setLanguage, setCurrency } = useFinance();
  const [messages, setMessages] = useState<AiMessage[]>([]);
  const [actions, setActions] = useState<Record<string, AgentAction>>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [pending, setPending] = useState<PendingRequest | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [controlOpen, setControlOpen] = useState(false);
  const [settings, setSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [alerts, setAlerts] = useState<AgentAlert[]>([]);
  const [alertsHidden, setAlertsHidden] = useState(false);
  const [editingVoice, setEditingVoice] = useState<{ id: string; text: string } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => { if (data.user) setUserId(data.user.id); });
  }, []);

  const refreshActions = useCallback(async (rows: AiMessage[]) => {
    const ids = [...new Set(rows.flatMap((m) => m.meta?.actions ?? []))];
    const loaded = await loadActions(ids);
    setActions((current) => ({ ...current, ...Object.fromEntries(loaded.map((a) => [a.id, a])) }));
  }, []);

  const loadHistory = useCallback(async (uid: string) => {
    const { data } = await supabase.from("chat_messages").select("id,role,content,created_at,meta").eq("user_id", uid).order("created_at", { ascending: false }).limit(60);
    if (!data) return;
    const rows = (data as unknown as AiMessage[]).reverse();
    setMessages(rows);
    void refreshActions(rows);
  }, [refreshActions]);

  useEffect(() => {
    if (!userId) return;
    void loadHistory(userId);
    supabase.from("ai_settings").select("memory_enabled,auto_execute,proactive_hints,server_transcription").eq("user_id", userId).maybeSingle()
      .then(({ data }) => { if (data) setSettings(data as AiSettings); });
    fetchHints().then((hints) => setAlerts(hints.alerts ?? [])).catch(() => undefined);
  }, [userId, loadHistory]);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, steps, pending]);

  const applyDirectives = (directives: ClientDirective[] | undefined) => {
    for (const directive of directives ?? []) {
      if (directive.type === "set_theme") setTheme(directive.value as AppTheme);
      else if (directive.type === "set_language") setLanguage(directive.value as Language);
      else if (directive.type === "set_currency") setCurrency(directive.value as Currency);
      else if (directive.type === "open_screen") openCubeScreen(directive.screen);
    }
  };

  const deliver = async (request: PendingRequest) => {
    if (!userId) return;
    setLoading(true); setSteps([]); setPending({ ...request, error: undefined, retryAt: undefined, canRetry: false });
    try {
      let final;
      for (let attempt = 0; ; attempt++) {
        try {
          final = await sendChat({ requestId: request.requestId, message: request.text, voice: request.voice, onSteps: setSteps });
          break;
        } catch (e) {
          // The same request id is safe to resend: the server never runs it twice.
          const transient = !(e instanceof AgentError) || e.code === "interrupted" || e.code === "in_progress";
          if (!transient || attempt >= 6) throw e;
          await wait(attempt === 0 ? 1500 : 5000);
        }
      }
      setActions((current) => ({ ...current, ...Object.fromEntries(final.actions.map((a) => [a.id, a])) }));
      setPending(null);
      await loadHistory(userId);
      applyDirectives(final.client);
    } catch (e) {
      const agentError = e instanceof AgentError ? e : null;
      const limited = agentError?.status === 429 && !!agentError.retryAt;
      setPending({
        ...request,
        error: limited ? agentError!.message.replace(/Можно продолжить .*? в \d\d:\d\d\./, `Можно продолжить ${formatRetry(agentError!.retryAt)}.`)
          : agentError?.code === "failed_before" ? t("Прошлая попытка не завершилась. Отправь сообщение заново.", "The previous attempt did not finish. Send the message again.")
          : agentError?.message ?? t("Нет связи с ассистентом. Проверь интернет и повтори.", "No connection to the assistant. Check the internet and retry."),
        retryAt: agentError?.retryAt,
        canRetry: !limited,
        // An interrupted request may still have finished on the server: resend it under the same id.
        sameId: !agentError || agentError.code === "interrupted" || agentError.code === "in_progress",
      });
    } finally {
      setLoading(false); setSteps([]);
    }
  };

  const sendMessage = (overrideText?: string, voice?: VoiceMeta) => {
    const text = (overrideText ?? input).trim();
    if (!text || !userId || loading) return;
    if (!overrideText) setInput("");
    void deliver({ requestId: crypto.randomUUID(), text, voice });
  };

  const retryPending = () => {
    if (!pending || loading) return;
    // A request the server closed as failed needs a new id; an interrupted one keeps its id so it cannot run twice.
    void deliver({ ...pending, requestId: pending.sameId ? pending.requestId : crypto.randomUUID() });
  };

  // Prefill: another screen queued a prompt via openAiChat.
  const prefillSentRef = useRef(false);
  useEffect(() => {
    if (!userId || prefillSentRef.current) return;
    const prefill = consumeAiChatPrefill();
    if (!prefill) return;
    prefillSentRef.current = true;
    setTimeout(() => sendMessage(prefill), 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const onConfirm = async (action: AgentAction, approve: boolean) => {
    try {
      const result = await confirmAction(action.id, approve);
      setActions((current) => ({ ...current, [action.id]: result.action }));
      applyDirectives(result.client);
      if (result.action.status === "failed") toast({ title: t("Действие не выполнено", "Action failed"), description: result.action.error ?? undefined, variant: "destructive" });
    } catch (e) {
      toast({ title: t("Не удалось обработать действие", "Could not process the action"), description: e instanceof AgentError ? e.message : undefined, variant: "destructive" });
      const [fresh] = await loadActions([action.id]);
      if (fresh) setActions((current) => ({ ...current, [fresh.id]: fresh }));
    }
  };

  const onUndo = async (action: AgentAction) => {
    try {
      const result = await undoAction(action.id);
      setActions((current) => ({ ...current, [action.id]: result.action }));
      toast({ title: t("Действие отменено", "Action undone") });
    } catch (e) {
      toast({ title: t("Не удалось отменить", "Could not undo"), description: e instanceof AgentError ? e.message : undefined, variant: "destructive" });
    }
  };

  const onEditCard = (action: AgentAction) => {
    setInput(`${t("Измени", "Change")} «${action.card?.title ?? action.summary}»: `);
    inputRef.current?.focus();
  };

  const [savedMindmaps, setSavedMindmaps] = useState<Record<string, boolean>>({});
  const saveMindmapToDiary = async (msgId: string, content: string) => {
    if (!userId) return;
    const { error } = await supabase.from("diary_entries").insert({ user_id: userId, content: content.replace(/\[\[MINDMAP\]\]/g, "").trim(), entry_type: "note" });
    if (error) { toast({ title: t("Ошибка", "Error"), description: error.message, variant: "destructive" }); return; }
    setSavedMindmaps((p) => ({ ...p, [msgId]: true }));
    toast({ title: t("Сохранено в дневник", "Saved to diary") });
  };

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const startLongPress = (id: string) => {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressTimer.current = window.setTimeout(() => setConfirmDeleteId(id), 500);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current) { window.clearTimeout(longPressTimer.current); longPressTimer.current = null; }
  };

  const deleteMessage = async (id: string) => {
    setConfirmDeleteId(null);
    const prev = messages;
    const target = messages.find((m) => m.id === id);
    setMessages((m) => m.filter((x) => x.id !== id));
    const { error } = await supabase.from("chat_messages").delete().eq("id", id);
    if (error) {
      setMessages(prev);
      toast({ title: t("Ошибка", "Error"), description: error.message, variant: "destructive" });
    } else if (target?.meta?.voice?.path) {
      void supabase.storage.from("ai-voice").remove([target.meta.voice.path]);
    }
  };

  const saveTranscript = async (resend: boolean) => {
    if (!editingVoice) return;
    const text = editingVoice.text.trim();
    if (!text) return;
    const { error } = await supabase.from("chat_messages").update({ content: text }).eq("id", editingVoice.id);
    if (error) { toast({ title: t("Не удалось сохранить расшифровку", "Could not save the transcript"), description: error.message, variant: "destructive" }); return; }
    setMessages((rows) => rows.map((m) => (m.id === editingVoice.id ? { ...m, content: text } : m)));
    setEditingVoice(null);
    if (resend) sendMessage(text);
  };

  return (
    <div className="flex flex-col h-full min-h-0 w-full overflow-hidden">
      <header className="shrink-0 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-border bg-card/70 backdrop-blur-xl" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.5rem)" }}>
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Bot className="w-4 h-4 text-primary" />
        </div>
        <h1 className="flex-1 text-base font-semibold text-foreground truncate">{t("AI Ассистент", "AI Assistant")}</h1>
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => setControlOpen(true)} aria-label={t("Управление ассистентом", "Assistant controls")}>
          <SlidersHorizontal className="w-4 h-4" />
        </Button>
      </header>

      <div data-testid="ai-quick-prompts" className="shrink-0 flex gap-2 overflow-x-auto no-scrollbar px-3 sm:px-4 py-2 border-b border-border/60">
        {[
          { label: t("Сводка дня", "Today"), prompt: "Дай сводку на сегодня: что запланировано, что не сделано и на что обратить внимание." },
          { label: t("Итоги недели", "Week"), prompt: "Подведи итоги недели по всем разделам с цифрами и рекомендациями." },
          { label: t("Финансы", "Finance"), prompt: "Проанализируй мои финансы за месяц: доходы, расходы, долги и цели. Сколько откладывать в день?" },
          { label: t("Привычки", "Habits"), prompt: "Проанализируй мои привычки: что выполняется, а что нет, и что с этим делать." },
          { label: t("Английский", "English"), prompt: "Как у меня дела с английским и что учить дальше?" },
        ].map((q) => (
          <button key={q.label} disabled={loading} onClick={() => sendMessage(q.prompt)}
            className="shrink-0 whitespace-nowrap text-xs px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-foreground disabled:opacity-50">
            {q.label}
          </button>
        ))}
      </div>

      <div className="chat-pattern flex-1 min-h-0">
        <div data-testid="ai-messages" className="h-full overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-4 py-3">
          <div className="space-y-4">
            {settings.proactive_hints && !alertsHidden && alerts.length > 0 && (
              <section data-testid="ai-hints" aria-label={t("Подсказки ассистента", "Assistant hints")} className="rounded-xl border border-border bg-card/80 backdrop-blur p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <AlertTriangle size={14} className="text-primary shrink-0" />
                  <p className="flex-1 text-xs font-semibold text-foreground">{t("На что обратить внимание", "Worth your attention")}</p>
                  <button onClick={() => setAlertsHidden(true)} aria-label={t("Скрыть подсказки", "Hide hints")} className="text-muted-foreground p-1"><X size={14} /></button>
                </div>
                <ul className="space-y-1.5">
                  {alerts.map((alert, index) => (
                    <li key={index} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${alert.level === "bad" ? "bg-destructive" : "bg-primary"}`} />
                      <span className="flex-1 break-words">{alert.text}</span>
                      <button onClick={() => openCubeScreen(alert.screen)} aria-label={t("Открыть раздел", "Open section")} className="text-primary shrink-0"><ArrowUpRight size={14} /></button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {messages.length === 0 && !pending && (
              <div className="text-center text-muted-foreground text-sm mt-12 whitespace-pre-line">
                {t(
                  "Привет! Я Cube AI 👋\nСкажи или напиши, что сделать: «потратил 500 на обед», «завтра в 8 тренировка», «напомни в 12 позвонить клиенту», «дай итоги недели». Я запишу, проверю и покажу результат.",
                  "Hi! I'm Cube AI 👋\nSay or type what to do: “spent 500 on lunch”, “workout tomorrow at 8”, “remind me at 12 to call the client”, “weekly summary”. I'll record it, verify it and show the result."
                )}
              </div>
            )}
            <AnimatePresence initial={false}>
              {messages.map((msg) => {
                if (msg.meta?.kind === "event") {
                  return <p key={msg.id} className="text-center text-[11px] text-muted-foreground">{msg.content}</p>;
                }
                const isMindmap = msg.role === "assistant" && msg.content.includes("[[MINDMAP]]");
                const displayContent = isMindmap ? msg.content.replace(/\[\[MINDMAP\]\]/g, "").trim() : msg.content;
                const isUser = msg.role === "user";
                const cards = (msg.meta?.actions ?? []).map((id) => actions[id]).filter(Boolean);
                return (
                  <motion.div key={msg.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}
                    className={`flex min-w-0 ${isUser ? "justify-end" : "justify-start"}`}>
                    <div
                      data-role={msg.role}
                      onPointerDown={() => startLongPress(msg.id)}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                      onContextMenu={(e) => { e.preventDefault(); setConfirmDeleteId(msg.id); }}
                      className={`relative min-w-0 ${isUser
                        ? "max-w-[85%] w-fit rounded-2xl rounded-br-md px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words [word-break:break-word] bg-primary text-primary-foreground select-none"
                        : "w-full text-foreground"}`}
                    >
                      {isUser ? (
                        msg.meta?.voice
                          ? <VoiceBubble voice={msg.meta.voice} text={displayContent} onEdit={() => setEditingVoice({ id: msg.id, text: msg.content })} />
                          : displayContent
                      ) : (
                        <>
                          <div className="ai-markdown select-none"><ReactMarkdown remarkPlugins={[remarkGfm]}>{displayContent}</ReactMarkdown></div>
                          {cards.length > 0 && (
                            <div className="mt-2 space-y-2" onPointerDown={(e) => e.stopPropagation()}>
                              {cards.map((action) => (
                                <ActionCard key={action.id} action={action}
                                  onConfirm={(approve) => onConfirm(action, approve)} onUndo={() => onUndo(action)}
                                  onOpen={() => action.card && openCubeScreen(action.card.screen)} onEdit={() => onEditCard(action)} />
                              ))}
                            </div>
                          )}
                          {isMindmap && (
                            <button onClick={() => saveMindmapToDiary(msg.id, displayContent)} disabled={savedMindmaps[msg.id]}
                              className="mt-2 inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full bg-primary text-primary-foreground disabled:opacity-70">
                              {savedMindmaps[msg.id]
                                ? <><Check className="w-3.5 h-3.5" />{t("Сохранено", "Saved")}</>
                                : <><BookmarkPlus className="w-3.5 h-3.5" />{t("Сохранить в дневник", "Save to diary")}</>}
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {pending && (
              <>
                <div className="flex justify-end min-w-0">
                  <div className="max-w-[85%] w-fit rounded-2xl rounded-br-md px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words [word-break:break-word] bg-primary text-primary-foreground opacity-80">
                    {pending.voice ? `🎤 ${pending.text}` : pending.text}
                  </div>
                </div>
                {loading && <AgentSteps steps={steps} live />}
                {pending.error && (
                  <div data-testid="ai-error" role="alert" className="rounded-xl border border-destructive/50 bg-card/80 backdrop-blur p-3 text-sm">
                    <p className="text-foreground break-words">{pending.error}</p>
                    <div className="mt-2 flex gap-2">
                      {pending.canRetry && <Button size="sm" className="h-8" onClick={retryPending}><RotateCcw size={14} />{t("Повторить", "Retry")}</Button>}
                      <Button size="sm" variant="ghost" className="h-8" onClick={() => { setInput(pending.text); setPending(null); }}>{t("Вернуть в поле ввода", "Back to input")}</Button>
                    </div>
                  </div>
                )}
              </>
            )}
            <div ref={bottomRef} />
          </div>
        </div>
      </div>

      <footer data-testid="ai-composer" className="shrink-0 px-3 sm:px-4 py-2 border-t border-border bg-card/70 backdrop-blur-xl">
        {recording && userId ? (
          <VoiceComposer
            userId={userId}
            language={language === "en" ? "en" : "ru"}
            serverAllowed={settings.server_transcription}
            onCancel={() => setRecording(false)}
            onSend={(text, voice) => { setRecording(false); sendMessage(text, voice); }}
          />
        ) : (
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("Напиши или скажи, что сделать…", "Type or say what to do…")}
              aria-label={t("Сообщение ассистенту", "Message to assistant")}
              disabled={loading}
              className="rounded-full"
            />
            {input.trim() ? (
              <Button size="icon" onClick={() => sendMessage()} disabled={loading} aria-label={t("Отправить", "Send")} className="rounded-full shrink-0">
                <Send className="w-4 h-4" />
              </Button>
            ) : (
              <Button size="icon" variant="secondary" onClick={() => setRecording(true)} disabled={loading || !userId} aria-label={t("Записать голосовое сообщение", "Record a voice message")} className="rounded-full shrink-0">
                <Mic className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}
      </footer>

      {userId && (
        <AiControlCenter open={controlOpen} onOpenChange={setControlOpen} userId={userId} settings={settings} onSettings={setSettings}
          onDataChanged={() => { void refreshActions(messages); }} />
      )}

      {editingVoice && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setEditingVoice(null)}>
          <div className="bg-card border border-border rounded-2xl p-4 max-w-sm w-full shadow-xl" onClick={(e) => e.stopPropagation()}>
            <p className="text-sm font-semibold text-foreground mb-2">{t("Расшифровка голосового сообщения", "Voice message transcript")}</p>
            <textarea value={editingVoice.text} onChange={(e) => setEditingVoice({ ...editingVoice, text: e.target.value })} rows={5}
              aria-label={t("Текст расшифровки", "Transcript text")}
              className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button className="rounded-xl" onClick={() => saveTranscript(false)}>{t("Сохранить", "Save")}</Button>
              <Button variant="secondary" className="rounded-xl" disabled={loading} onClick={() => saveTranscript(true)}>{t("Сохранить и отправить заново", "Save and resend")}</Button>
              <Button variant="ghost" className="rounded-xl" onClick={() => setEditingVoice(null)}>{t("Отмена", "Cancel")}</Button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteId && (
        <div className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setConfirmDeleteId(null)}>
          <div className="bg-card border border-border rounded-2xl p-4 max-w-xs w-full shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-3">
              <Trash2 className="w-5 h-5 text-destructive" />
              <p className="text-sm font-semibold text-foreground">{t("Удалить это сообщение?", "Delete this message?")}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 rounded-xl" onClick={() => setConfirmDeleteId(null)}>{t("Нет", "No")}</Button>
              <Button variant="destructive" className="flex-1 rounded-xl" onClick={() => deleteMessage(confirmDeleteId)}>{t("Да", "Yes")}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AiChat;
