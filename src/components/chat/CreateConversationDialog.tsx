import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProfile, ConversationType } from "@/lib/chat/types";
import { displayName } from "@/lib/chat/utils";
import { toast } from "sonner";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  type: Exclude<ConversationType, "direct">;
  onCreated: (id: string) => void;
}

const names = { group: "группу", community: "сообщество", workgroup: "рабочую группу" };

export function CreateConversationDialog({ open, onOpenChange, userId, type, onCreated }: Props) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [contacts, setContacts] = useState<ChatProfile[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);
  const [createdId, setCreatedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(""); setDescription(""); setSelected([]); setIsPublic(false); setCreatedId(null);
    supabase.from("contacts").select("contact_id").eq("user_id", userId).then(async ({ data }) => {
      const ids = (data || []).map((row) => row.contact_id);
      if (!ids.length) { setContacts([]); return; }
      const { data: profiles } = await supabase.rpc("get_cube_profiles", { _ids: ids });
      setContacts((profiles || []) as ChatProfile[]);
    });
  }, [open, userId, type]);

  const create = async () => {
    if (!title.trim()) return;
    setCreating(true);
    const { data: id, error } = createdId ? { data: createdId, error: null } : await supabase.rpc("create_group_conversation", {
      _title: title.trim(), _description: description.trim(), _type: type,
      _member_ids: selected, _is_public: type === "community" ? isPublic : false,
    });
    if (error) { toast.error(error.message); setCreating(false); return; }
    if (!id) { setCreating(false); return; }
    setCreatedId(id);
    const metadata = type === "community"
      ? await supabase.from("communities").upsert({ conversation_id: id }, { onConflict: "conversation_id", ignoreDuplicates: true })
      : type === "workgroup" ? await supabase.from("workgroups").upsert({ conversation_id: id, project_goal: description.trim() }, { onConflict: "conversation_id", ignoreDuplicates: true }) : null;
    if (metadata?.error) { toast.error("Не удалось сохранить настройки. Повторите создание — переписка не будет продублирована."); setCreating(false); return; }
    setCreating(false);
    toast.success("Создано");
    onCreated(id);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Создать {names[type]}</DialogTitle>
          <DialogDescription>{type === "community" ? "Объединяйте людей по интересам и целям." : type === "workgroup" ? "Общий чат, файлы и результаты команды." : "Добавьте участников из контактов сейчас или по ссылке позже."}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2"><Label>Название</Label><Input disabled={creating || !!createdId} value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} placeholder={type === "workgroup" ? "Команда проекта" : type === "community" ? "Cube Productivity" : "Название группы"} /></div>
        <div className="space-y-2"><Label>Описание</Label><Textarea disabled={creating || !!createdId} value={description} maxLength={1000} onChange={(event) => setDescription(event.target.value)} /></div>
        {type === "community" && <label className="flex items-center justify-between rounded-xl border border-border p-3"><span><span className="block text-sm font-medium">Публичное сообщество</span><span className="text-xs text-muted-foreground">Просмотр без вступления</span></span><Switch disabled={creating || !!createdId} checked={isPublic} onCheckedChange={setIsPublic} /></label>}
        <div className="space-y-2">
          <Label>Участники из контактов</Label>
          {contacts.length === 0 && <p className="text-sm text-muted-foreground">Контактов пока нет — можно пригласить участников ссылкой после создания.</p>}
          {contacts.map((profile) => <label key={profile.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-secondary/50 cursor-pointer"><Checkbox disabled={creating || !!createdId} checked={selected.includes(profile.id)} onCheckedChange={(checked) => setSelected((current) => checked === true ? [...current, profile.id] : current.filter((id) => id !== profile.id))} /><span className="text-sm">{displayName(profile.username, profile.full_name)} <span className="text-muted-foreground">@{profile.username}</span></span></label>)}
        </div>
        <Button onClick={create} disabled={creating || !title.trim()} className="w-full">{creating ? "Сохраняем…" : createdId ? "Повторить сохранение настроек" : "Создать"}</Button>
      </DialogContent>
    </Dialog>
  );
}
