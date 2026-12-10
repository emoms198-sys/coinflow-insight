import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { ChatResultDraft, ConversationSummary } from "@/lib/chat/types";
import { displayName } from "@/lib/chat/utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: ChatResultDraft | null;
  onShared?: () => void;
}

export function ShareResultDialog({ open, onOpenChange, draft, onShared }: Props) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [selectedMetrics, setSelectedMetrics] = useState<Record<string, boolean>>({});
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open) return;
    setConversationId("");
    setSelectedMetrics({});
    supabase.rpc("list_cube_conversations").then(({ data, error }) => {
      if (error) toast.error(error.message);
      else setConversations((data || []) as ConversationSummary[]);
    });
  }, [open]);

  if (!draft) return null;
  const metrics = Object.entries(draft.data);

  const share = async () => {
    if (!conversationId) return;
    setSending(true);
    const data = Object.fromEntries(metrics.filter(([key]) => selectedMetrics[key]).map(([key, value]) => [key, value]));
    const { data: result, error } = await supabase.from("shared_results").insert({
      owner_id: (await supabase.auth.getUser()).data.user?.id || "",
      result_type: draft.resultType,
      title: draft.title,
      result_date: draft.resultDate || new Date().toISOString().slice(0, 10),
      data,
      source_path: draft.sourcePath,
    }).select("id").single();
    if (error) {
      toast.error(error.message);
      setSending(false);
      return;
    }
    const { error: messageError } = await supabase.from("messages").insert({
      conversation_id: conversationId,
      sender_id: (await supabase.auth.getUser()).data.user?.id || "",
      content: draft.title,
      message_type: "result",
      shared_result_id: result.id,
    });
    setSending(false);
    if (messageError) {
      toast.error(messageError.message);
      return;
    }
    toast.success("Результат отправлен");
    onOpenChange(false);
    onShared?.();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Поделиться результатом</DialogTitle>
          <DialogDescription>Выберите чат и показатели. Ничто из приватных данных не добавляется автоматически.</DialogDescription>
        </DialogHeader>
        <div className="rounded-xl border border-border bg-secondary/40 p-3">
          <p className="font-medium">{draft.title}</p>
          <p className="text-xs text-muted-foreground mt-1">{draft.resultDate || new Date().toLocaleDateString("ru-RU")}</p>
        </div>
        <div className="space-y-3">
          <Label>Куда отправить</Label>
          <Select value={conversationId} onValueChange={setConversationId}>
            <SelectTrigger><SelectValue placeholder="Выберите переписку" /></SelectTrigger>
            <SelectContent>
              {conversations.map((conversation) => (
                <SelectItem key={conversation.conversation_id} value={conversation.conversation_id}>
                  {conversation.type === "direct" ? displayName(conversation.other_username, conversation.other_full_name) : conversation.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {conversations.length === 0 && <p className="text-sm text-muted-foreground">Сначала создайте личный чат или группу в разделе «Чаты».</p>}
        </div>
        {metrics.length > 0 && (
          <div className="space-y-3">
            <Label>Показатели в карточке</Label>
            {metrics.map(([key, value]) => (
              <label key={key} className="flex items-center gap-3 rounded-lg border border-border p-3 cursor-pointer">
                <Checkbox checked={!!selectedMetrics[key]} onCheckedChange={(checked) => setSelectedMetrics((current) => ({ ...current, [key]: checked === true }))} />
                <span className="text-sm flex-1">{key}</span>
                <span className="text-sm text-muted-foreground">{String(value)}</span>
              </label>
            ))}
          </div>
        )}
        <Button onClick={share} disabled={!conversationId || sending} className="w-full">{sending ? "Отправляем…" : "Отправить"}</Button>
      </DialogContent>
    </Dialog>
  );
}
