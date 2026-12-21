import { useEffect, useRef, useState } from "react";
import { BarChart3, Eye, FileText, Mic, Paperclip, Pencil, Plus, Square, Trash2, X, ShoppingBag } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { supabase } from "@/integrations/supabase/client";
import type { CubeMessage } from "@/lib/chat/types";
import { cleanPollOptions, isValidPoll } from "@/lib/chat/community";
import { buildAttachmentPath, formatFileSize, validateChatFile } from "@/lib/chat/utils";
import { ChatAvatar } from "./ChatAvatar";
import { PostText } from "./PostCard";
import { toast } from "sonner";

export interface PostDraft {
  id: string;
  content: string;
  poll_question: string | null;
  poll_options: string[];
  updated_at: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conversationId: string;
  userId: string;
  communityTitle: string;
  communityAvatar: string | null;
  editing?: CubeMessage | null;
  draft?: PostDraft | null;
  onPublished: (postId: string) => void;
  onDraftsChanged: () => void;
}

export function PostComposer({ open, onOpenChange, conversationId, userId, communityTitle, communityAvatar, editing, draft, onPublished, onDraftsChanged }: Props) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [pollOn, setPollOn] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [recording, setRecording] = useState(false);
  const [draftId, setDraftId] = useState<string | null>(null);
  // Products of the shop linked to this community; chosen ones are published as cards.
  const [products, setProducts] = useState<{ id: string; title: string }[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const clientId = useRef(crypto.randomUUID());
  const fileInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    if (!open) return;
    clientId.current = crypto.randomUUID();
    setPicked([]); setPickerOpen(false);
    supabase.from("shops").select("id").eq("community_id", conversationId).maybeSingle().then(async ({ data: shop }) => {
      if (!shop) { setProducts([]); return; }
      const { data } = await supabase.from("listings").select("id,title").eq("shop_id", shop.id).eq("status", "active").order("created_at", { ascending: false }).order("id").limit(200);
      setProducts(data ?? []);
    });
    setFiles([]); setPreview(false); setProgress(null); setBusy(false);
    setText(editing?.content ?? draft?.content ?? "");
    setDraftId(draft?.id ?? null);
    setPollOn(!editing && !!draft?.poll_question);
    setQuestion(draft?.poll_question ?? "");
    setOptions(draft?.poll_options?.length ? draft.poll_options : ["", ""]);
  }, [open, editing, draft]);

  useEffect(() => () => { recorder.current?.stop(); }, []);

  const addFiles = (list: File[]) => {
    const invalid = list.map(validateChatFile).find(Boolean);
    if (invalid) { toast.error(invalid); return; }
    setFiles((current) => [...current, ...list].slice(0, 10));
  };

  const toggleRecording = async () => {
    if (recording) { recorder.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const media = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      media.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      media.onstop = () => {
        setRecording(false);
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunks, { type: media.mimeType || "audio/webm" });
        if (blob.size) addFiles([new File([blob], `voice-${Date.now()}.webm`, { type: blob.type })]);
      };
      recorder.current = media; media.start(); setRecording(true);
    } catch { toast.error("Разрешите доступ к микрофону для записи"); }
  };

  const pollValid = !pollOn || isValidPoll(question, options);
  const hasContent = text.trim().length > 0 || files.length > 0 || (pollOn && pollValid) || picked.length > 0;
  const canPublish = editing ? text.trim() !== editing.content.trim() : hasContent && pollValid;

  const saveDraft = async () => {
    setBusy(true);
    const row = {
      conversation_id: conversationId, author_id: userId, content: text,
      poll_question: pollOn && question.trim() ? question.trim() : null,
      poll_options: pollOn ? cleanPollOptions(options) : [],
    };
    const { error } = draftId
      ? await supabase.from("community_post_drafts").update(row).eq("id", draftId)
      : await supabase.from("community_post_drafts").insert(row);
    setBusy(false);
    if (error) { toast.error("Не удалось сохранить черновик"); return; }
    toast.success(files.length ? "Черновик сохранён. Файлы добавляются при публикации." : "Черновик сохранён");
    onDraftsChanged(); onOpenChange(false);
  };

  const publish = async () => {
    setBusy(true);
    if (editing) {
      const { error } = await supabase.rpc("edit_community_post", { _message_id: editing.id, _content: text.trim() });
      setBusy(false);
      if (error) { toast.error("Не удалось сохранить изменения"); return; }
      toast.success("Публикация изменена");
      onPublished(editing.id); onOpenChange(false);
      return;
    }
    const { data: postId, error } = picked.length
      ? await supabase.rpc("publish_community_listings", { _conversation_id: conversationId, _content: text.trim(), _listing_ids: picked, _client_id: clientId.current })
      : await supabase.rpc("publish_community_post", {
        _conversation_id: conversationId, _content: text.trim(), _client_id: clientId.current,
        _poll_question: pollOn ? question.trim() : null, _poll_options: pollOn ? cleanPollOptions(options) : null, _draft_id: draftId,
      });
    if (error || !postId) { setBusy(false); toast.error("Не удалось опубликовать. Проверьте, что у вас есть разрешение."); return; }
    let failed = 0;
    if (files.length) setProgress(0);
    for (let index = 0; index < files.length; index += 1) {
      const file = files[index];
      const path = buildAttachmentPath(conversationId, postId, file.name);
      const upload = await supabase.storage.from("chat-attachments").upload(path, file, { contentType: file.type, upsert: false });
      if (upload.error) failed += 1;
      else {
        const saved = await supabase.from("message_attachments").insert({ message_id: postId, bucket_id: "chat-attachments", storage_path: path, file_name: file.name, file_size: file.size, mime_type: file.type });
        if (saved.error) { failed += 1; await supabase.storage.from("chat-attachments").remove([path]); }
      }
      setProgress(Math.round(((index + 1) / files.length) * 100));
    }
    setBusy(false); setProgress(null);
    if (failed) toast.error(`Опубликовано, но ${failed} файл(ов) не загрузились`); else toast.success("Опубликовано");
    if (draftId) onDraftsChanged();
    onPublished(postId); onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="flex max-h-[90vh] max-w-md flex-col gap-3 overflow-hidden p-0" data-testid="post-composer">
        <DialogHeader className="px-5 pt-5">
          <DialogTitle>{editing ? "Редактировать публикацию" : "Новая публикация"}</DialogTitle>
          <DialogDescription>Публикуется от имени сообщества «{communityTitle}».</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5">
          {preview ? (
            <div className="card-glass space-y-3 p-4" data-testid="post-preview">
              <div className="flex items-center gap-3">
                <ChatAvatar path={communityAvatar} name={communityTitle} className="h-9 w-9" fallbackClassName="bg-primary/10 text-primary text-sm font-semibold" />
                <div><p className="text-sm font-semibold">{communityTitle}</p><p className="text-[11px] text-muted-foreground">Предпросмотр</p></div>
              </div>
              {text.trim() ? <PostText text={text.trim()} /> : <p className="text-sm text-muted-foreground">Текста нет.</p>}
              {files.map((file, index) => <p key={index} className="flex items-center gap-2 text-xs text-muted-foreground"><FileText size={14} />{file.name} · {formatFileSize(file.size)}</p>)}
              {pollOn && pollValid && (
                <div className="rounded-2xl border border-border bg-secondary/40 p-3">
                  <p className="text-sm font-semibold">{question.trim()}</p>
                  <div className="mt-2 space-y-1.5">{cleanPollOptions(options).map((option, index) => <p key={index} className="rounded-xl border border-border px-3 py-2 text-sm">{option}</p>)}</div>
                </div>
              )}
            </div>
          ) : (
            <>
              <textarea
                value={text} onChange={(event) => setText(event.target.value)} maxLength={10000} rows={6} aria-label="Текст публикации"
                placeholder="Текст публикации. Ссылки станут активными автоматически."
                className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2.5 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm"
              />
              {!editing && (
                <>
                  <input ref={fileInput} type="file" multiple className="hidden" aria-label="Файлы публикации" accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.rar,.7z,.txt" onChange={(event) => { addFiles(Array.from(event.target.files || [])); event.target.value = ""; }} />
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="secondary" onClick={() => fileInput.current?.click()}><Paperclip size={15} />Фото, видео, файл</Button>
                    <Button type="button" size="sm" variant={recording ? "destructive" : "secondary"} onClick={toggleRecording}>{recording ? <Square size={14} /> : <Mic size={15} />}{recording ? "Остановить" : "Голосовое"}</Button>
                    <Button type="button" size="sm" variant={pollOn ? "default" : "secondary"} onClick={() => setPollOn((value) => !value)} aria-pressed={pollOn}><BarChart3 size={15} />Опрос</Button>
                    {products.length > 0 && <Button type="button" size="sm" variant={picked.length ? "default" : "secondary"} onClick={() => { setPickerOpen((value) => !value); setPollOn(false); }} aria-pressed={pickerOpen}><ShoppingBag size={15} />Товары{picked.length ? ` · ${picked.length}` : ""}</Button>}
                  </div>
                  {pickerOpen && (
                    <div className="space-y-2 rounded-2xl border border-border p-3" data-testid="product-picker">
                      <p className="text-xs text-muted-foreground">Выберите до 10 товаров магазина: один — карточка товара, несколько — подборка. Опрос к такой публикации не добавляется.</p>
                      <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto">{products.map((product) => { const on = picked.includes(product.id); return <button key={product.id} type="button" aria-pressed={on} onClick={() => setPicked((current) => on ? current.filter((id) => id !== product.id) : current.length < 10 ? [...current, product.id] : current)} className={`max-w-full truncate rounded-full border px-3 py-1.5 text-xs ${on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{product.title}</button>; })}</div>
                    </div>
                  )}
                  {files.length > 0 && (
                    <ul className="space-y-1.5" data-testid="composer-files">
                      {files.map((file, index) => (
                        <li key={`${file.name}-${index}`} className="flex items-center gap-2 rounded-xl bg-secondary/60 px-3 py-2 text-sm">
                          <FileText size={15} className="shrink-0 text-primary" />
                          <span className="min-w-0 flex-1 truncate">{file.name}</span>
                          <span className="shrink-0 text-xs text-muted-foreground">{formatFileSize(file.size)}</span>
                          <button type="button" aria-label={`Убрать ${file.name}`} onClick={() => setFiles((current) => current.filter((_, i) => i !== index))} className="text-muted-foreground hover:text-destructive"><X size={15} /></button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {pollOn && (
                    <div className="space-y-2 rounded-2xl border border-border p-3" data-testid="poll-builder">
                      <Input value={question} maxLength={300} onChange={(event) => setQuestion(event.target.value)} placeholder="Вопрос опроса" aria-label="Вопрос опроса" />
                      {options.map((option, index) => (
                        <div key={index} className="flex gap-2">
                          <Input value={option} maxLength={120} onChange={(event) => setOptions((current) => current.map((item, i) => i === index ? event.target.value : item))} placeholder={`Вариант ${index + 1}`} aria-label={`Вариант ${index + 1}`} />
                          {options.length > 2 && <Button type="button" size="icon" variant="ghost" aria-label={`Удалить вариант ${index + 1}`} onClick={() => setOptions((current) => current.filter((_, i) => i !== index))}><Trash2 size={15} /></Button>}
                        </div>
                      ))}
                      {options.length < 8 && <Button type="button" size="sm" variant="ghost" onClick={() => setOptions((current) => [...current, ""])}><Plus size={15} />Добавить вариант</Button>}
                      {!pollValid && <p className="text-xs text-muted-foreground">Нужен вопрос и от 2 до 8 вариантов ответа.</p>}
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {progress !== null && <div><Progress value={progress} /><p className="mt-1 text-xs text-muted-foreground">Загрузка файлов: {progress}%</p></div>}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((value) => !value)} aria-pressed={preview}>{preview ? <Pencil size={15} /> : <Eye size={15} />}{preview ? "Редактор" : "Предпросмотр"}</Button>
          <span className="flex-1" />
          {!editing && <Button type="button" variant="secondary" size="sm" onClick={saveDraft} disabled={busy || (!text.trim() && !(pollOn && question.trim()))}>В черновики</Button>}
          <Button type="button" size="sm" onClick={publish} disabled={busy || !canPublish}>{editing ? "Сохранить" : "Опубликовать"}</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
