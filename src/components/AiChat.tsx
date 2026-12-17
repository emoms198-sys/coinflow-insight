import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { Send, Bot, Loader2, BookmarkPlus, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "@/hooks/use-toast";
import { consumeAiChatPrefill } from "@/lib/aiChatBridge";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

const AiChat = () => {
  const { t } = useFinance();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUserId(data.user.id);
    });
  }, []);

  const loadHistory = async (uid: string) => {
    const { data } = await supabase
      .from("chat_messages")
      .select("id,role,content,created_at")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(60);
    if (data) setMessages((data as ChatMessage[]).reverse());
  };

  useEffect(() => {
    if (!userId) return;
    loadHistory(userId);
  }, [userId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Prefill: if another screen queued a prompt via openAiChat, auto-send it.
  const prefillSentRef = useRef(false);
  useEffect(() => {
    if (!userId || prefillSentRef.current) return;
    const prefill = consumeAiChatPrefill();
    if (!prefill) return;
    prefillSentRef.current = true;
    // Defer so history load completes first
    setTimeout(() => sendMessage(prefill), 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const sendMessage = async (overrideText?: string) => {
    const raw = overrideText ?? input;
    if (!raw.trim() || !userId || loading) return;
    const text = raw.trim();
    if (!overrideText) setInput("");
    setLoading(true);

    // Optimistic user message
    const tempId = crypto.randomUUID();
    setMessages((prev) => [
      ...prev,
      { id: tempId, role: "user", content: text, created_at: new Date().toISOString() },
    ]);

    try {
      const { data, error } = await supabase.functions.invoke("ai_chat", {
        body: { message: text, request_id: tempId },
      });

      if (error) {
        const response = (error as { context?: Response }).context;
        const detail = response ? await response.json().catch(() => null) : null;
        throw new Error(detail?.message || t("Нет связи с ассистентом. Попробуй позже.", "No connection to the assistant. Try again later."));
      }

      const reply = data?.reply || "Ошибка получения ответа";
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: reply,
          created_at: new Date().toISOString(),
        },
      ]);
      // Refresh with real DB ids so per-message delete targets correct rows
      loadHistory(userId);
    } catch (e) {
      console.error(e);
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: e instanceof Error ? e.message : t("Произошла ошибка. Попробуй позже.", "An error occurred. Try again later."),
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const [savedMindmaps, setSavedMindmaps] = useState<Record<string, boolean>>({});

  const saveMindmapToDiary = async (msgId: string, content: string) => {
    if (!userId) return;
    const cleaned = content.replace(/\[\[MINDMAP\]\]/g, "").trim();
    const { error } = await supabase.from("diary_entries").insert({
      user_id: userId,
      content: cleaned,
      entry_type: "note",
    });
    if (error) {
      toast({ title: t("Ошибка", "Error"), description: error.message, variant: "destructive" });
      return;
    }
    setSavedMindmaps((p) => ({ ...p, [msgId]: true }));
    toast({ title: t("Сохранено в дневник", "Saved to diary") });
  };

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const longPressTimer = useRef<number | null>(null);

  const startLongPress = (id: string) => {
    if (longPressTimer.current) window.clearTimeout(longPressTimer.current);
    longPressTimer.current = window.setTimeout(() => {
      setConfirmDeleteId(id);
    }, 500);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const deleteMessage = async (id: string) => {
    setConfirmDeleteId(null);
    const prev = messages;
    setMessages((m) => m.filter((x) => x.id !== id));
    const { error } = await supabase.from("chat_messages").delete().eq("id", id);
    if (error) {
      setMessages(prev);
      toast({ title: t("Ошибка", "Error"), description: error.message, variant: "destructive" });
    }
  };


  return (
    <div className="flex flex-col h-full min-h-0 w-full overflow-hidden">
      <header className="shrink-0 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-border bg-card/70 backdrop-blur-xl" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 0.5rem)" }}>
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
          <Bot className="w-4 h-4 text-primary" />
        </div>
        <h1 className="text-base font-semibold text-foreground truncate">
          {t("AI Ассистент", "AI Assistant")}
        </h1>
      </header>

      <div data-testid="ai-quick-prompts" className="shrink-0 flex gap-2 overflow-x-auto no-scrollbar px-3 sm:px-4 py-2 border-b border-border/60">
        {[
          { label: t("Возможности Cube", "Cube guide"), prompt: "Какие разделы и возможности есть в Cube?" },
          { label: t("Финансы", "Finance"), prompt: "Как добавить долг и финансовую цель в Cube?" },
          { label: t("Привычки", "Habits"), prompt: "Как настроить привычку и напоминания в Cube?" },
          { label: t("Английский", "English"), prompt: "Как изучать английский в Cube?" },
        ].map((q) => (
          <button
            key={q.label}
            disabled={loading}
            onClick={() => sendMessage(q.prompt)}
            className="shrink-0 whitespace-nowrap text-xs px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-foreground disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      <div className="chat-pattern flex-1 min-h-0">
        <div data-testid="ai-messages" className="h-full overflow-y-auto overflow-x-hidden overscroll-contain px-3 sm:px-4 py-3">
          <div className="space-y-4">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground text-sm mt-16 whitespace-pre-line">
              {t(
                "Привет! Я AI-ассистент Cube 👋\nЯ помогу разобраться в Cube: финансах, привычках, английском, дневнике и чатах. Спроси, как пользоваться нужной функцией. Я даю советы, но не управляю записями.",
                "Hi! I'm the Cube AI assistant 👋\nI can explain Cube: finances, habits, English, diary and chats. Ask how to use a feature. I give advice but do not manage records."
              )}
            </div>
          )}
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isMindmap = msg.role === "assistant" && msg.content.includes("[[MINDMAP]]");
              const displayContent = isMindmap ? msg.content.replace(/\[\[MINDMAP\]\]/g, "").trim() : msg.content;
              const isUser = msg.role === "user";
              return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex min-w-0 ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  data-role={msg.role}
                  onPointerDown={() => startLongPress(msg.id)}
                  onPointerUp={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onContextMenu={(e) => { e.preventDefault(); setConfirmDeleteId(msg.id); }}
                  className={`relative min-w-0 select-none ${
                    isUser
                      ? "max-w-[85%] w-fit rounded-2xl rounded-br-md px-3.5 py-2 text-sm leading-relaxed whitespace-pre-wrap break-words [word-break:break-word] bg-primary text-primary-foreground"
                      : "w-full text-foreground"
                  }`}
                >
                  {!isUser ? (
                    <>
                      <div className="ai-markdown">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{displayContent}</ReactMarkdown>
                      </div>
                      {isMindmap && (
                        <button
                          onClick={() => saveMindmapToDiary(msg.id, displayContent)}
                          disabled={savedMindmaps[msg.id]}
                          className="mt-2 inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-full bg-primary text-primary-foreground disabled:opacity-70"
                        >
                          {savedMindmaps[msg.id] ? (
                            <><Check className="w-3.5 h-3.5" />{t("Сохранено", "Saved")}</>
                          ) : (
                            <><BookmarkPlus className="w-3.5 h-3.5" />{t("Сохранить в дневник", "Save to diary")}</>
                          )}
                        </button>
                      )}
                    </>
                  ) : (
                    displayContent
                  )}
                </div>
              </motion.div>
              );
            })}
          </AnimatePresence>
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-2 items-center text-sm text-muted-foreground"
            >
              <Loader2 className="w-4 h-4 animate-spin" />
              {t("Думаю…", "Thinking…")}
            </motion.div>
          )}
          <div ref={bottomRef} />
          </div>
        </div>
      </div>

      <footer data-testid="ai-composer" className="shrink-0 px-3 sm:px-4 py-2 border-t border-border bg-card/70 backdrop-blur-xl">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("Напиши сообщение...", "Type a message...")}
            aria-label={t("Сообщение ассистенту", "Message to assistant")}
            disabled={loading}
            className="rounded-full"
          />
          <Button
            size="icon"
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            aria-label={t("Отправить", "Send")}
            className="rounded-full shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </footer>

      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="bg-card border border-border rounded-2xl p-4 max-w-xs w-full shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 mb-3">
              <Trash2 className="w-5 h-5 text-destructive" />
              <p className="text-sm font-semibold text-foreground">
                {t("Удалить это сообщение?", "Delete this message?")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={() => setConfirmDeleteId(null)}
              >
                {t("Нет", "No")}
              </Button>
              <Button
                variant="destructive"
                className="flex-1 rounded-xl"
                onClick={() => deleteMessage(confirmDeleteId)}
              >
                {t("Да", "Yes")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AiChat;
