import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Check, CheckCheck, File as FileIcon, Forward, Loader2, Mic, MoreHorizontal, Paperclip, Pin, Reply, Search, Send, Settings, SmilePlus, Square, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChatAvatar } from "./ChatAvatar";
import { Progress } from "@/components/ui/progress";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ListingCards, OrderCard } from "@/components/market/ChatCards";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProfile, ConversationSummary, CubeMessage, MessageAttachment } from "@/lib/chat/types";
import { buildAttachmentPath, displayName, isChatNearBottom, messageTypeForFile, validateChatFile } from "@/lib/chat/utils";
import { AttachmentView } from "./AttachmentView";
import { ConversationSettings } from "./ConversationSettings";
import { ChatCover } from "./ChatCover";
import { PeerProfile } from "./PeerProfile";
import { toast } from "sonner";

const MESSAGE_SELECT = "*,message_attachments(*),message_reactions(*),message_reads(*),shared_results(*),message_listings(position,listings(id,title,price,discount_price,photos,status)),orders(id,number,status,total,shop_id,buyer_id)";
const REACTIONS = ["👍", "❤️", "🔥", "🎉", "😊"];

interface Props {
  conversation: ConversationSummary;
  conversations: ConversationSummary[];
  userId: string;
  onBack: () => void;
  onChanged: () => void;
  onLeft: () => void;
  onOpenCommunity?: (conversationId: string) => void;
}

export function ConversationView({ conversation, conversations, userId, onBack, onChanged, onLeft, onOpenCommunity }: Props) {
  const [peerOpen, setPeerOpen] = useState(false);
  const [messages, setMessages] = useState<CubeMessage[]>([]);
  const messagesRef = useRef<CubeMessage[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ChatProfile>>({});
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [replyTo, setReplyTo] = useState<CubeMessage | null>(null);
  const [reactionFor, setReactionFor] = useState<string | null>(null);
  const [forwarding, setForwarding] = useState<CubeMessage | null>(null);
  const [forwardTarget, setForwardTarget] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [failedFiles, setFailedFiles] = useState<File[]>([]);
  const [recording, setRecording] = useState(false);
  const [typing, setTyping] = useState<Record<string, { name: string; at: number }>>({});
  const fileInput = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const followBottom = useRef(true);
  const prependPosition = useRef<{ height: number; top: number } | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const typingChannel = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeout = useRef<number | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => { messagesRef.current = messages; }, [messages]);

  useEffect(() => {
    let active = true;
    setCoverPath(null);
    if (conversation.type !== "community") return;
    supabase.from("communities").select("cover_url").eq("conversation_id", conversation.conversation_id).maybeSingle().then(({ data }) => {
      if (active) setCoverPath(data?.cover_url || null);
    });
    return () => { active = false; };
  }, [conversation.conversation_id, conversation.type, settingsOpen]);

  const fetchMessage = useCallback(async (id: string) => {
    const { data, error } = await supabase.from("messages").select(MESSAGE_SELECT).eq("id", id).single();
    if (error) return null;
    return data as unknown as CubeMessage;
  }, []);

  const loadProfiles = useCallback(async (rows: CubeMessage[]) => {
    const ids = [...new Set(rows.map((message) => message.sender_id))];
    if (!ids.length) return;
    const { data } = await supabase.rpc("get_cube_profiles", { _ids: ids });
    if (data) setProfiles((current) => ({ ...current, ...Object.fromEntries(data.map((profile) => [profile.id, profile as ChatProfile])) }));
  }, []);

  const loadMessages = useCallback(async (before?: string, query = "") => {
    if (!before) setLoading(true);
    let request = supabase.from("messages").select(MESSAGE_SELECT).eq("conversation_id", conversation.conversation_id).order("created_at", { ascending: false }).limit(31);
    if (before) request = request.lt("created_at", before);
    if (query.trim()) request = request.ilike("content", `%${query.trim()}%`);
    const { data, error } = await request;
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    const rows = ((data || []) as unknown as CubeMessage[]).reverse();
    setHasMore((data || []).length > 30);
    const visible = rows.slice(data && data.length > 30 ? 1 : 0);
    if (before && scrollRef.current) prependPosition.current = { height: scrollRef.current.scrollHeight, top: scrollRef.current.scrollTop };
    setMessages((current) => before ? [...visible, ...current] : visible);
    loadProfiles(visible);
    if (!before && !query) {
      supabase.rpc("mark_conversation_read", { _conversation_id: conversation.conversation_id, _mark_read: true }).then(() => onChanged());
    }
  }, [conversation.conversation_id, loadProfiles, onChanged]);

  useEffect(() => {
    followBottom.current = true;
    prependPosition.current = null;
    setMessages([]); setSearch(""); setSearchOpen(false); setReplyTo(null); setPeerOpen(false);
    loadMessages(undefined, "");
    const channel = supabase.channel(`cube-messages-${conversation.conversation_id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation.conversation_id}` }, async (payload) => {
        const message = await fetchMessage(payload.new.id as string);
        if (!message) return;
        setMessages((current) => current.some((item) => item.id === message.id || item.client_id === message.client_id) ? current.map((item) => item.client_id === message.client_id ? message : item) : [...current, message]);
        loadProfiles([message]);
        if (message.sender_id !== userId) supabase.rpc("mark_conversation_read", { _conversation_id: conversation.conversation_id, _mark_read: true });
        onChanged();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversation.conversation_id}` }, async (payload) => {
        const message = await fetchMessage(payload.new.id as string);
        if (message) setMessages((current) => current.map((item) => item.id === message.id ? message : item));
      }).subscribe((status) => {
        if (status === "SUBSCRIBED") loadMessages(undefined, "");
      });
    const refresh = window.setInterval(async () => {
      const ids = messagesRef.current.filter((message) => !message.pending && !message.failed).map((message) => message.id);
      if (!ids.length) return;
      const { data } = await supabase.from("messages").select(MESSAGE_SELECT).in("id", ids);
      if (data) setMessages((current) => current.map((message) => (data as unknown as CubeMessage[]).find((row) => row.id === message.id) || message));
    }, 5000);
    return () => { window.clearInterval(refresh); supabase.removeChannel(channel); };
  }, [conversation.conversation_id, fetchMessage, loadMessages, loadProfiles, onChanged, userId]);

  useEffect(() => {
    const channel = supabase.channel(`typing:${conversation.conversation_id}`, { config: { private: true } });
    channel.on("broadcast", { event: "typing" }, ({ payload }) => {
      if (payload.user_id === userId) return;
      setTyping((current) => ({ ...current, [payload.user_id]: { name: payload.name, at: Date.now() } }));
      window.setTimeout(() => setTyping((current) => {
        const next = { ...current };
        if (Date.now() - (next[payload.user_id]?.at || 0) >= 2500) delete next[payload.user_id];
        return next;
      }), 2700);
    }).subscribe();
    typingChannel.current = channel;
    return () => { supabase.removeChannel(channel); typingChannel.current = null; };
  }, [conversation.conversation_id, userId]);

  useLayoutEffect(() => {
    const area = scrollRef.current;
    if (!area) return;
    if (prependPosition.current) {
      area.scrollTop = prependPosition.current.top + area.scrollHeight - prependPosition.current.height;
      prependPosition.current = null;
    } else if (followBottom.current) area.scrollTop = area.scrollHeight;
  }, [messages, conversation.conversation_id]);

  useEffect(() => {
    const area = scrollRef.current;
    if (!area) return;
    const observer = new ResizeObserver(() => { if (followBottom.current) area.scrollTop = area.scrollHeight; });
    observer.observe(area);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const field = composerRef.current;
    if (!field) return;
    field.style.height = "40px";
    field.style.height = `${Math.min(120, Math.max(40, field.scrollHeight))}px`;
  }, [input]);

  const signalTyping = () => {
    if (typingTimeout.current) return;
    const profile = profiles[userId];
    typingChannel.current?.send({ type: "broadcast", event: "typing", payload: { user_id: userId, name: displayName(profile?.username, profile?.full_name) } });
    typingTimeout.current = window.setTimeout(() => { typingTimeout.current = null; }, 1500);
  };

  const deliver = async (draft: CubeMessage) => {
    setMessages((current) => current.map((item) => item.id === draft.id ? { ...item, pending: true, failed: false } : item));
    const { data, error } = await supabase.from("messages").insert({
      client_id: draft.client_id, conversation_id: draft.conversation_id, sender_id: userId,
      content: draft.content, message_type: draft.message_type,
      reply_to_message_id: draft.reply_to_message_id,
      forwarded_from_message_id: draft.forwarded_from_message_id,
      shared_result_id: draft.shared_result_id,
    }).select(MESSAGE_SELECT).single();
    if (error) {
      if (error.code === "23505") {
        const { data: existing } = await supabase.from("messages").select(MESSAGE_SELECT).eq("sender_id", userId).eq("client_id", draft.client_id).single();
        if (existing) {
          setMessages((current) => current.map((item) => item.client_id === draft.client_id ? existing as unknown as CubeMessage : item));
          onChanged();
          return;
        }
      }
      setMessages((current) => current.map((item) => item.id === draft.id ? { ...item, pending: false, failed: true } : item));
      return;
    }
    const saved = data as unknown as CubeMessage;
    setMessages((current) => current.map((item) => item.id === draft.id ? saved : item));
    onChanged();
  };

  const sendText = async () => {
    const content = input.trim();
    if (!content) return;
    const now = new Date().toISOString();
    const draft: CubeMessage = {
      id: `pending-${crypto.randomUUID()}`, client_id: crypto.randomUUID(), conversation_id: conversation.conversation_id,
      sender_id: userId, content, message_type: conversation.type === "community" ? "post" : "text",
      reply_to_message_id: replyTo?.id || null, forwarded_from_message_id: null, shared_result_id: null,
      is_pinned: false, deleted_at: null, created_at: now, pending: true,
    };
    setMessages((current) => [...current, draft]);
    setInput(""); setReplyTo(null);
    await deliver(draft);
  };

  const uploadFiles = async (files: File[], voice = false) => {
    if (!files.length) return;
    const invalid = files.map(validateChatFile).find(Boolean);
    if (invalid) { toast.error(invalid); return; }
    setFailedFiles([]); setUploadProgress(0);
    const type = voice ? "voice" : messageTypeForFile(files[0].type);
    const { data: savedMessage, error } = await supabase.from("messages").insert({
      conversation_id: conversation.conversation_id, sender_id: userId,
      content: voice ? "Голосовое сообщение" : files.length > 1 ? `${files.length} вложений` : files[0].name,
      message_type: type,
    }).select("id").single();
    if (error) { toast.error(error.message); setUploadProgress(null); setFailedFiles(files); return; }
    const failed: File[] = [];
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const path = buildAttachmentPath(conversation.conversation_id, savedMessage.id, file.name);
      const { error: uploadError } = await supabase.storage.from("chat-attachments").upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) { failed.push(file); continue; }
      const { error: attachmentError } = await supabase.from("message_attachments").insert({
        message_id: savedMessage.id, bucket_id: "chat-attachments", storage_path: path,
        file_name: file.name, file_size: file.size, mime_type: file.type,
      });
      if (attachmentError) { await supabase.storage.from("chat-attachments").remove([path]); failed.push(file); }
      setUploadProgress(Math.round(((index + 1) / files.length) * 100));
    }
    const full = await fetchMessage(savedMessage.id);
    if (full) setMessages((current) => current.some((item) => item.id === full.id) ? current.map((item) => item.id === full.id ? full : item) : [...current, full]);
    setUploadProgress(null); setFailedFiles(failed); onChanged();
    if (failed.length) toast.error(`${failed.length} файлов не отправлены. Можно повторить.`); else toast.success("Вложение отправлено");
  };

  const toggleRecording = async () => {
    if (recording) { recorder.current?.stop(); setRecording(false); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      mediaRecorder.onstop = () => {
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks, { type: mediaRecorder.mimeType || "audio/webm" });
        uploadFiles([new File([blob], `voice-${Date.now()}.webm`, { type: blob.type })], true);
      };
      recorder.current = mediaRecorder; mediaRecorder.start(); setRecording(true);
    } catch { toast.error("Разрешите доступ к микрофону для записи"); }
  };

  const react = async (message: CubeMessage, emoji: string) => {
    const existing = message.message_reactions?.some((reaction) => reaction.user_id === userId && reaction.emoji === emoji);
    const request = existing
      ? supabase.from("message_reactions").delete().eq("message_id", message.id).eq("user_id", userId).eq("emoji", emoji)
      : supabase.from("message_reactions").insert({ message_id: message.id, user_id: userId, emoji });
    const { error } = await request;
    if (error) toast.error(error.message);
    setReactionFor(null);
    const updated = await fetchMessage(message.id);
    if (updated) setMessages((current) => current.map((item) => item.id === updated.id ? updated : item));
  };

  const removeMessage = async (message: CubeMessage) => {
    if (!window.confirm("Удалить это сообщение?")) return;
    const { error } = await supabase.rpc("delete_cube_message", { _message_id: message.id });
    if (error) toast.error(error.message);
    else setMessages((current) => current.map((item) => item.id === message.id ? { ...item, deleted_at: new Date().toISOString(), content: "", message_attachments: [] } : item));
  };

  const pinMessage = async (message: CubeMessage) => {
    const { error } = await supabase.rpc("toggle_cube_message_pin", { _message_id: message.id, _pinned: !message.is_pinned });
    if (error) toast.error(error.message);
    else setMessages((current) => current.map((item) => item.id === message.id ? { ...item, is_pinned: !item.is_pinned } : item));
  };

  const reportMessage = async (message: CubeMessage) => {
    const reason = window.prompt("Причина жалобы", "Спам или нарушение правил");
    if (!reason?.trim()) return;
    const { error } = await supabase.from("chat_reports").insert({ reporter_id: userId, reported_user_id: message.sender_id, message_id: message.id, reason: reason.trim() });
    if (error) toast.error(error.message); else toast.success("Жалоба отправлена");
  };

  const forward = async () => {
    if (!forwarding || !forwardTarget) return;
    const source = forwarding;
    const { data: targetMessage, error } = await supabase.from("messages").insert({
      conversation_id: forwardTarget, sender_id: userId, content: source.content,
      message_type: source.message_type, forwarded_from_message_id: source.id,
      shared_result_id: source.shared_result_id,
    }).select("id").single();
    if (error) { toast.error(error.message); return; }
    const copiedPaths: string[] = [];
    try {
      for (const attachment of source.message_attachments || []) {
        const { data: signed, error: signError } = await supabase.storage.from(attachment.bucket_id).createSignedUrl(attachment.storage_path, 120);
        if (signError || !signed) throw new Error("Файл недоступен");
        const response = await fetch(signed.signedUrl);
        if (!response.ok) throw new Error("Не удалось скачать файл");
        const blob = await response.blob();
        const path = buildAttachmentPath(forwardTarget, targetMessage.id, attachment.file_name);
        const { error: uploadError } = await supabase.storage.from("chat-attachments").upload(path, blob, { contentType: attachment.mime_type });
        if (uploadError) throw uploadError;
        copiedPaths.push(path);
        const { error: attachmentError } = await supabase.from("message_attachments").insert({ message_id: targetMessage.id, bucket_id: "chat-attachments", storage_path: path, file_name: attachment.file_name, file_size: attachment.file_size, mime_type: attachment.mime_type });
        if (attachmentError) throw attachmentError;
      }
    } catch {
      if (copiedPaths.length) await supabase.storage.from("chat-attachments").remove(copiedPaths);
      await supabase.rpc("delete_cube_message", { _message_id: targetMessage.id });
      toast.error("Не удалось переслать вложение. Повторите отправку.");
      onChanged();
      return;
    }
    setForwarding(null); setForwardTarget(""); toast.success("Сообщение переслано"); onChanged();
  };

  const title = conversation.type === "direct" ? displayName(conversation.other_username, conversation.other_full_name) : conversation.title || "Cube Chat";
  const pinned = messages.filter((message) => message.is_pinned && !message.deleted_at);
  const typingNames = Object.values(typing).map((item) => item.name);

  return <section className="relative flex flex-col h-full min-h-0 bg-background">
    <header className="flex items-center gap-2 px-3 py-3 border-b border-border bg-card/70 backdrop-blur-xl shrink-0">
      <Button variant="ghost" size="icon" onClick={onBack} aria-label="Назад к чатам"><ArrowLeft size={20} /></Button>
      {conversation.type === "direct" && conversation.other_user_id
        ? <button type="button" onClick={() => setPeerOpen(true)} data-testid="open-peer-profile" aria-label={`Открыть профиль: ${title}`} className="flex min-w-0 flex-1 items-center gap-2 text-left"><ChatAvatar path={conversation.other_avatar_url} name={title} /><span className="block min-w-0 flex-1"><span className="block font-semibold truncate">{title}</span><span className="block text-xs text-muted-foreground truncate">{typingNames.length ? `${typingNames.join(", ")} печатает…` : conversation.type === "direct" ? `@${conversation.other_username}` : conversation.type === "community" ? "Сообщество" : conversation.type === "workgroup" ? "Рабочая группа" : "Группа"}</span></span></button>
        : <><ChatAvatar path={conversation.avatar_url} name={title} /><div className="min-w-0 flex-1"><h2 className="font-semibold truncate">{title}</h2><p className="text-xs text-muted-foreground truncate">{typingNames.length ? `${typingNames.join(", ")} печатает…` : conversation.type === "direct" ? `@${conversation.other_username}` : conversation.type === "community" ? "Сообщество" : conversation.type === "workgroup" ? "Рабочая группа" : "Группа"}</p></div></>}
      <Button variant="ghost" size="icon" onClick={() => setSearchOpen((value) => !value)} aria-label="Поиск по сообщениям"><Search size={18} /></Button>
      {conversation.type !== "direct" && <Button variant="ghost" size="icon" onClick={() => setSettingsOpen(true)} aria-label="Настройки группы"><Settings size={18} /></Button>}
    </header>
    {conversation.type === "community" && <ChatCover path={coverPath} name={title} />}
    {searchOpen && <div className="flex gap-2 p-2 border-b border-border"><Input value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") loadMessages(undefined, search); }} placeholder="Поиск по сообщениям" /><Button variant="secondary" onClick={() => loadMessages(undefined, search)}>Найти</Button><Button variant="ghost" size="icon" onClick={() => { setSearch(""); loadMessages(undefined, ""); }}><X size={17} /></Button></div>}
    {pinned.length > 0 && <button onClick={() => document.getElementById(`message-${pinned[pinned.length - 1].id}`)?.scrollIntoView({ behavior: "smooth" })} className="flex items-center gap-2 px-4 py-2 text-xs bg-secondary/60 border-b border-border"><Pin size={13} /><span className="truncate">{pinned[pinned.length - 1].content}</span></button>}
    <div className="chat-pattern flex-1 min-h-0">
    <div ref={scrollRef} data-testid="chat-messages" onScroll={(event) => { const area = event.currentTarget; followBottom.current = isChatNearBottom(area.scrollHeight, area.scrollTop, area.clientHeight); }} className="h-full overflow-y-auto overscroll-contain px-3 py-4 space-y-3">
      {hasMore && <div className="text-center"><Button variant="ghost" size="sm" onClick={() => messages[0] && loadMessages(messages[0].created_at)}>Загрузить предыдущие</Button></div>}
      {loading && <div className="flex justify-center py-10"><Loader2 className="animate-spin text-muted-foreground" /></div>}
      {!loading && messages.length === 0 && <div className="text-center py-16 text-muted-foreground"><MessageCircleIcon /><p className="text-sm">Начните переписку первым сообщением</p></div>}
      {messages.map((message) => {
        const own = message.sender_id === userId;
        const sender = profiles[message.sender_id];
        const replied = message.reply_to_message_id ? messages.find((item) => item.id === message.reply_to_message_id) : null;
        const receipts = message.message_reads?.filter((item) => item.user_id !== userId) || [];
        const isRead = receipts.some((item) => item.read_at);
        const delivered = receipts.length > 0;
        return <div id={`message-${message.id}`} key={message.id} className={`flex ${own ? "justify-end" : "justify-start"} group`}>
          <div className={`max-w-[85%] rounded-2xl px-3 py-2 break-words [overflow-wrap:anywhere] ${own ? "bg-primary text-primary-foreground rounded-br-md" : "bg-card border border-border rounded-bl-md"}`}>
            {!own && conversation.type !== "direct" && <p className="text-xs font-medium text-primary mb-1">{displayName(sender?.username, sender?.full_name)}</p>}
            {message.forwarded_from_message_id && !message.deleted_at && <p className="text-xs opacity-70 mb-1">Пересланное сообщение</p>}
            {replied && <div className="text-xs rounded-lg bg-background/20 px-2 py-1 mb-2 border-l-2 border-current opacity-80">{replied.content || "Вложение"}</div>}
            {message.deleted_at ? <p className="text-sm italic opacity-60">Сообщение удалено</p> : <>
              {message.shared_results && <a href={message.shared_results.source_path} className="block rounded-xl bg-background/20 p-3 mb-2"><p className="font-semibold">{message.shared_results.title}</p><p className="text-xs opacity-70 mb-2">{message.shared_results.result_date}</p>{Object.entries(message.shared_results.data || {}).map(([key, value]) => <div key={key} className="flex justify-between gap-4 text-sm"><span>{key}</span><strong>{String(value)}</strong></div>)}</a>}
              <OrderCard order={message.orders} userId={userId} />
              {message.content && message.message_type !== "result" && message.message_type !== "order" && !["image", "video", "audio", "voice", "file"].includes(message.message_type) && <p className="text-sm whitespace-pre-wrap">{message.content}</p>}
              <ListingCards items={message.message_listings} />
              <div className="space-y-2">{message.message_attachments?.map((attachment) => <AttachmentView key={attachment.id} attachment={attachment} />)}</div>
              {["image", "video", "audio", "voice", "file"].includes(message.message_type) && !message.message_attachments?.length && <p className="text-sm">{message.content}</p>}
            </>}
            <div className="flex items-center justify-end gap-1 mt-1 text-[10px] opacity-70"><span>{new Date(message.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</span>{own && (message.pending ? <Loader2 size={11} className="animate-spin" /> : message.failed ? <button onClick={() => deliver(message)} className="text-destructive">Повторить</button> : conversation.type === "direct" ? isRead ? <CheckCheck size={13} className="text-primary-foreground" /> : delivered ? <CheckCheck size={13} /> : <Check size={13} /> : null)}</div>
            {!message.deleted_at && !message.pending && <div className={`flex gap-0.5 mt-1 ${own ? "justify-end" : "justify-start"} opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity`}>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setReplyTo(message)} aria-label="Ответить"><Reply size={13} /></Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setReactionFor(reactionFor === message.id ? null : message.id)} aria-label="Добавить реакцию"><SmilePlus size={13} /></Button>
              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setForwarding(message)} aria-label="Переслать"><Forward size={13} /></Button>
              {conversation.type !== "direct" && ["owner", "admin", "moderator"].includes(conversation.role) && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => pinMessage(message)} aria-label="Закрепить"><Pin size={13} /></Button>}
              {(own || ["owner", "admin", "moderator"].includes(conversation.role)) && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeMessage(message)} aria-label="Удалить"><Trash2 size={13} /></Button>}
              {!own && <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => reportMessage(message)} aria-label="Пожаловаться"><MoreHorizontal size={13} /></Button>}
            </div>}
            {reactionFor === message.id && <div className="flex gap-1 rounded-full bg-background/80 p-1 mt-1">{REACTIONS.map((emoji) => <button key={emoji} onClick={() => react(message, emoji)} className="p-1 hover:scale-125 transition-transform">{emoji}</button>)}</div>}
            {!!message.message_reactions?.length && <div className="flex flex-wrap gap-1 mt-1">{Object.entries(message.message_reactions.reduce<Record<string, number>>((acc, reaction) => ({ ...acc, [reaction.emoji]: (acc[reaction.emoji] || 0) + 1 }), {})).map(([emoji, count]) => <button key={emoji} onClick={() => react(message, emoji)} className="rounded-full bg-background/25 px-2 py-0.5 text-xs">{emoji} {count}</button>)}</div>}
          </div>
        </div>;
      })}
    </div>
    </div>
    {replyTo && <div className="flex items-center gap-2 px-3 py-2 bg-secondary/60 border-t border-border"><Reply size={15} /><div className="min-w-0 flex-1"><p className="text-xs font-medium">Ответ на сообщение</p><p className="text-xs truncate text-muted-foreground">{replyTo.content || "Вложение"}</p></div><Button variant="ghost" size="icon" onClick={() => setReplyTo(null)}><X size={16} /></Button></div>}
    {uploadProgress !== null && <div className="px-4 py-2"><Progress value={uploadProgress} /><p className="text-xs text-muted-foreground mt-1">Загрузка: {uploadProgress}%</p></div>}
    {failedFiles.length > 0 && <div className="flex items-center gap-2 px-3 py-2 bg-destructive/10"><FileIcon size={15} /><span className="text-xs flex-1">Не отправлено: {failedFiles.map((file) => file.name).join(", ")}</span><Button size="sm" variant="outline" onClick={() => uploadFiles(failedFiles)}>Повторить</Button></div>}
    <footer data-testid="chat-composer" className="flex items-end gap-2 px-3 py-3 border-t border-border bg-card/70 shrink-0">
      <input ref={fileInput} type="file" multiple className="hidden" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.7z,.txt" onChange={(event) => { uploadFiles(Array.from(event.target.files || [])); event.target.value = ""; }} />
      <Button variant="ghost" size="icon" onClick={() => fileInput.current?.click()} disabled={uploadProgress !== null} aria-label="Прикрепить файлы"><Paperclip size={20} /></Button>
      <textarea ref={composerRef} rows={1} aria-label="Текст сообщения" value={input} onChange={(event) => { setInput(event.target.value); signalTyping(); }} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); sendText(); } }} placeholder={conversation.type === "community" ? "Новая публикация…" : "Сообщение…"} className="flex-1 min-w-0 h-10 max-h-[120px] resize-none rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" maxLength={10000} />
      {input.trim() ? <Button size="icon" onClick={sendText} aria-label="Отправить"><Send size={18} /></Button> : <Button variant={recording ? "destructive" : "ghost"} size="icon" onClick={toggleRecording} aria-label={recording ? "Остановить запись" : "Записать голосовое"}>{recording ? <Square size={17} /> : <Mic size={19} />}</Button>}
    </footer>
    {peerOpen && conversation.other_user_id && <PeerProfile peerId={conversation.other_user_id} userId={userId} conversationId={conversation.conversation_id} onBack={() => setPeerOpen(false)} onMessage={() => setPeerOpen(false)} onOpenCommunity={onOpenCommunity} />}
    <ConversationSettings conversation={conversation} userId={userId} open={settingsOpen} onOpenChange={setSettingsOpen} onChanged={onChanged} onLeft={onLeft} />
    <Dialog open={!!forwarding} onOpenChange={(open) => !open && setForwarding(null)}><DialogContent className="max-w-sm"><DialogHeader><DialogTitle>Переслать сообщение</DialogTitle></DialogHeader><Select value={forwardTarget} onValueChange={setForwardTarget}><SelectTrigger><SelectValue placeholder="Выберите переписку" /></SelectTrigger><SelectContent>{conversations.filter((item) => item.conversation_id !== conversation.conversation_id).map((item) => <SelectItem key={item.conversation_id} value={item.conversation_id}>{item.type === "direct" ? displayName(item.other_username, item.other_full_name) : item.title}</SelectItem>)}</SelectContent></Select><Button onClick={forward} disabled={!forwardTarget}>Переслать</Button></DialogContent></Dialog>
  </section>;
}

function MessageCircleIcon() {
  return <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">✦</div>;
}
