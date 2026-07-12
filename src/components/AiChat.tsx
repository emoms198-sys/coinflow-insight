import { useState, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { Send, Bot, User, Loader2, BookmarkPlus, Check, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { motion, AnimatePresence } from "framer-motion";
import ReactMarkdown from "react-markdown";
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
      .select("*")
      .eq("user_id", uid)
      .order("created_at", { ascending: true })
      .limit(50);
    if (data) setMessages(data as ChatMessage[]);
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
        body: { message: text },
      });

      if (error) throw error;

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
          content: t("Произошла ошибка. Попробуй позже.", "An error occurred. Try again later."),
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
    <div className="px-4 pt-10 pb-24 max-w-md mx-auto flex flex-col h-[calc(100vh-4rem)] overflow-x-hidden w-full">
      <div className="flex items-center gap-2 mb-4">
        <Bot className="w-6 h-6 text-primary" />
        <h1 className="text-xl font-bold text-foreground">
          {t("AI Ассистент", "AI Assistant")}
        </h1>
      </div>

      <div className="flex flex-wrap gap-2 mb-3">
        {[
          { label: t("Дай отчёт", "Full report"), prompt: "Дай полный отчёт по всем разделам с цифрами и рекомендациями." },
          { label: t("Финансы", "Finance"), prompt: "Проанализируй мои финансы: долги, расходы, кассовый разрыв. Сколько откладывать в день?" },
          { label: t("Привычки", "Habits"), prompt: "Проанализируй мои привычки за последний месяц: что работает, а что нет." },
          { label: t("Английский", "English"), prompt: "Как у меня дела с английским и что учить дальше?" },
        ].map((q) => (
          <button
            key={q.label}
            disabled={loading}
            onClick={() => sendMessage(q.prompt)}
            className="text-xs px-3 py-1.5 rounded-full bg-secondary hover:bg-secondary/80 text-foreground disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      <ScrollArea className="flex-1 pr-2 -mr-2 overflow-x-hidden">
        <div className="space-y-3 pb-2">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground text-sm mt-16 whitespace-pre-line">
              {t(
                "Привет! Я AI-ассистент Cube 👋\nЯ вижу все твои данные — спроси про финансы, привычки, английский или дневник, или нажми «Дай отчёт».",
                "Hi! I'm the Cube AI assistant 👋\nI see all your data — ask about finances, habits, English, diary, or tap “Full report”."
              )}
            </div>
          )}
          <AnimatePresence initial={false}>
            {messages.map((msg) => {
              const isMindmap = msg.role === "assistant" && msg.content.includes("[[MINDMAP]]");
              const displayContent = isMindmap ? msg.content.replace(/\[\[MINDMAP\]\]/g, "").trim() : msg.content;
              return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2 }}
                className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                {msg.role === "assistant" && (
                  <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                    <Bot className="w-4 h-4 text-primary" />
                  </div>
                )}
                <div
                  onPointerDown={() => startLongPress(msg.id)}
                  onPointerUp={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onContextMenu={(e) => { e.preventDefault(); setConfirmDeleteId(msg.id); }}
                  className={`relative max-w-[85%] w-fit rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap box-border [word-break:break-word] select-none ${
                    msg.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-md"
                      : "bg-muted text-foreground rounded-bl-md"
                  }`}
                >
                  {msg.role === "assistant" ? (
                    <>
                      <div className="prose prose-sm dark:prose-invert w-full max-w-full break-words [overflow-wrap:anywhere] [word-break:break-word] [&>p]:m-0 [&_pre]:whitespace-pre-wrap [&_pre]:break-words [&_code]:break-words">
                        <ReactMarkdown>{displayContent}</ReactMarkdown>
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
                {msg.role === "user" && (
                  <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center shrink-0 mt-1">
                    <User className="w-4 h-4 text-primary-foreground" />
                  </div>
                )}
              </motion.div>
              );
            })}
          </AnimatePresence>
          {loading && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex gap-2 items-center"
            >
              <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
                <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
              </div>
            </motion.div>
          )}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>


      <div className="fixed bottom-16 left-0 right-0 z-40 px-4 pb-3 pt-2 bg-background/95 backdrop-blur-sm">
        <div className="max-w-md mx-auto flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t("Напиши сообщение...", "Type a message...")}
            disabled={loading}
            className="rounded-full"
          />
          <Button
            size="icon"
            onClick={() => sendMessage()}
            disabled={!input.trim() || loading}
            className="rounded-full shrink-0"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>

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
