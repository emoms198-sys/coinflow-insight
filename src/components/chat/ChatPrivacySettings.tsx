import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Privacy {
  direct_messages: "everyone" | "contacts" | "nobody";
  contact_requests: "everyone" | "nobody";
  group_invites: "everyone" | "contacts" | "nobody";
  community_invites: "everyone" | "contacts" | "nobody";
  username_visibility: "everyone" | "contacts" | "nobody";
  avatar_visibility: "everyone" | "contacts" | "nobody";
  activity_visibility: "everyone" | "contacts" | "nobody";
  cover_visibility: "everyone" | "contacts" | "nobody";
  communities_visibility: "everyone" | "contacts" | "nobody";
  show_online: boolean;
  read_receipts: boolean;
}

const defaults: Privacy = { direct_messages: "contacts", contact_requests: "everyone", group_invites: "contacts", community_invites: "contacts", username_visibility: "everyone", avatar_visibility: "everyone", activity_visibility: "contacts", cover_visibility: "everyone", communities_visibility: "contacts", show_online: true, read_receipts: true };

export function ChatPrivacySettings({ userId, open, onOpenChange }: { userId: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [settings, setSettings] = useState<Privacy>(defaults);
  useEffect(() => {
    if (!open) return;
    supabase.from("user_privacy_settings").select("direct_messages,contact_requests,group_invites,community_invites,username_visibility,avatar_visibility,activity_visibility,cover_visibility,communities_visibility,show_online,read_receipts").eq("user_id", userId).maybeSingle().then(({ data }) => { if (data) setSettings(data as Privacy); });
  }, [open, userId]);

  const update = async <K extends keyof Privacy>(key: K, value: Privacy[K]) => {
    const previous = settings;
    setSettings({ ...settings, [key]: value });
    const { error } = await supabase.from("user_privacy_settings").update({ [key]: value }).eq("user_id", userId);
    if (error) { setSettings(previous); toast.error(error.message); }
  };

  const choice = (key: keyof Pick<Privacy, "direct_messages" | "group_invites" | "community_invites" | "username_visibility" | "avatar_visibility" | "activity_visibility" | "cover_visibility" | "communities_visibility">, label: string, allowNobody = true) => (
    <div className="space-y-2" key={key}>
      <Label>{label}</Label>
      <Select value={settings[key]} onValueChange={(value) => update(key, value as Privacy[typeof key])}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value="everyone">Все</SelectItem><SelectItem value="contacts">Только контакты</SelectItem>{allowNobody && <SelectItem value="nobody">Никто</SelectItem>}</SelectContent>
      </Select>
    </div>
  );

  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-md max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Приватность Cube Chat</DialogTitle><DialogDescription>Настройки действуют при проверке доступа в базе данных.</DialogDescription></DialogHeader>
    {choice("direct_messages", "Кто может писать личные сообщения")}
    {choice("group_invites", "Кто может добавлять меня в группы")}
    {choice("community_invites", "Кто может приглашать в сообщества")}
    {choice("username_visibility", "Кто может находить меня")}
    {choice("avatar_visibility", "Кто видит фотографию профиля")}
    {choice("cover_visibility", "Кто видит обложку профиля")}
    {choice("communities_visibility", "Кто видит общие сообщества")}
    {choice("activity_visibility", "Кто видит мою активность")}
    <div className="space-y-2"><Label>Кто может отправлять запросы в контакты</Label><Select value={settings.contact_requests} onValueChange={(value) => update("contact_requests", value as Privacy["contact_requests"])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="everyone">Все</SelectItem><SelectItem value="nobody">Никто</SelectItem></SelectContent></Select></div>
    <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-3"><span className="text-sm">Показывать статус онлайн</span><Switch checked={settings.show_online} onCheckedChange={(value) => update("show_online", value)} /></label>
    <label className="flex items-center justify-between gap-4 rounded-lg border border-border p-3"><span className="text-sm">Отправлять подтверждения прочтения</span><Switch checked={settings.read_receipts} onCheckedChange={(value) => update("read_receipts", value)} /></label>
  </DialogContent></Dialog>;
}
