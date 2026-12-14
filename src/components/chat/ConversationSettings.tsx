import { useCallback, useEffect, useState } from "react";
import { Camera, Copy, LogOut, UserPlus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChatAvatar } from "./ChatAvatar";
import { ChatCover } from "./ChatCover";
import { CommunityJoinRequests } from "./CommunityJoinRequests";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProfile, ConversationSummary } from "@/lib/chat/types";
import { canManageChat, canUseChatPermission, displayName } from "@/lib/chat/utils";
import { toast } from "sonner";

interface Member { user_id: string; role: string }
interface Props { conversation: ConversationSummary; userId: string; open: boolean; onOpenChange: (open: boolean) => void; onChanged: () => void; onLeft: () => void }

export function ConversationSettings({ conversation, userId, open, onOpenChange, onChanged, onLeft }: Props) {
  const [members, setMembers] = useState<Member[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ChatProfile>>({});
  const [contacts, setContacts] = useState<ChatProfile[]>([]);
  const [adding, setAdding] = useState("");
  const [editTitle, setEditTitle] = useState(conversation.title || "");
  const [editDescription, setEditDescription] = useState(conversation.description || "");
  const [avatarPath, setAvatarPath] = useState(conversation.avatar_url);
  const [uploading, setUploading] = useState(false);
  const [invitePermission, setInvitePermission] = useState("admins");
  const [infoPermission, setInfoPermission] = useState("admins");
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [isPublic, setIsPublic] = useState(false);

  useEffect(() => {
    if (!open) return;
    setEditTitle(conversation.title || "");
    setEditDescription(conversation.description || "");
    setAvatarPath(conversation.avatar_url);
  }, [open, conversation.title, conversation.description, conversation.avatar_url]);

  const load = useCallback(async () => {
    if (!open || conversation.type === "direct") return;
    const [memberResult, contactResult, settingsResult, communityResult] = await Promise.all([
      supabase.from("conversation_members").select("user_id,role").eq("conversation_id", conversation.conversation_id),
      supabase.from("contacts").select("contact_id").eq("user_id", userId),
      supabase.from("conversations").select("invite_permission,info_permission,is_public").eq("id", conversation.conversation_id).single(),
      conversation.type === "community" ? supabase.from("communities").select("cover_url").eq("conversation_id", conversation.conversation_id).maybeSingle() : Promise.resolve({ data: null, error: null }),
    ]);
    const error = memberResult.error || contactResult.error || settingsResult.error || communityResult.error;
    if (error) { toast.error(error.message); return; }
    const memberRows = memberResult.data;
    const contactRows = contactResult.data;
    if (settingsResult.data) {
      setInvitePermission(settingsResult.data.invite_permission);
      setInfoPermission(settingsResult.data.info_permission);
      setIsPublic(settingsResult.data.is_public);
    }
    setCoverPath(communityResult.data?.cover_url || null);
    const rows = (memberRows || []) as Member[];
    setMembers(rows);
    const ids = [...new Set([...rows.map((row) => row.user_id), ...(contactRows || []).map((row) => row.contact_id)])];
    if (ids.length) {
      const { data } = await supabase.rpc("get_cube_profiles", { _ids: ids });
      const map = Object.fromEntries((data || []).map((profile) => [profile.id, profile as ChatProfile]));
      setProfiles(map);
      setContacts((contactRows || []).map((row) => map[row.contact_id]).filter(Boolean));
    }
  }, [open, conversation.conversation_id, conversation.type, userId]);
  useEffect(() => { load(); }, [load]);

  const saveDetails = async () => {
    const { error } = await supabase.from("conversations").update({ title: editTitle.trim(), description: editDescription.trim() }).eq("id", conversation.conversation_id);
    if (error) toast.error(error.message); else { toast.success("Настройки сохранены"); onChanged(); }
  };

  const savePermissions = async () => {
    setSavingPermissions(true);
    const { error, data } = await supabase.from("conversations").update({ invite_permission: invitePermission, info_permission: infoPermission, is_public: isPublic }).eq("id", conversation.conversation_id).select("id").single();
    setSavingPermissions(false);
    if (error || !data) toast.error(error?.message || "Настройки не сохранены");
    else { toast.success("Права участников сохранены"); onChanged(); }
  };

  const uploadAvatar = async (file?: File, cover = false) => {
    if (!file || !file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) { toast.error("Выберите изображение до 5 МБ"); return; }
    setUploading(true);
    const path = `conversation/${conversation.conversation_id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg"}`;
    const { error } = await supabase.storage.from("chat-avatars").upload(path, file, { contentType: file.type });
    if (!error) {
      const { error: updateError } = cover
        ? await supabase.from("communities").update({ cover_url: path }).eq("conversation_id", conversation.conversation_id).select("conversation_id").single()
        : await supabase.from("conversations").update({ avatar_url: path }).eq("id", conversation.conversation_id).select("id").single();
      if (updateError) { toast.error(updateError.message); await supabase.storage.from("chat-avatars").remove([path]); }
      else { if (cover) setCoverPath(path); else setAvatarPath(path); onChanged(); }
    } else toast.error(error.message);
    setUploading(false);
  };

  const invite = async () => {
    const { data: token, error } = await supabase.rpc("create_conversation_invite", { _conversation_id: conversation.conversation_id });
    if (error) { toast.error(error.message); return; }
    const url = `${window.location.origin}/?chat_invite=${token}`;
    if (navigator.share) {
      try { await navigator.share({ title: conversation.title || "Cube Chat", text: `Приглашение в ${conversation.title || "Cube Chat"}`, url }); return; } catch (error) { if ((error as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); toast.success("Ссылка-приглашение скопирована"); }
    catch { toast.error("Не удалось скопировать приглашение. Разрешите доступ к буферу обмена."); }
  };

  const add = async () => {
    if (!adding) return;
    const { error } = await supabase.rpc("add_conversation_member", { _conversation_id: conversation.conversation_id, _target_id: adding });
    if (error) toast.error(error.message); else { setAdding(""); load(); onChanged(); }
  };

  const transferOwnership = async (target: string) => {
    if (!window.confirm("Передать права владельца этому участнику?")) return;
    const { error } = await supabase.rpc("transfer_conversation_ownership", { _conversation_id: conversation.conversation_id, _target_id: target });
    if (error) toast.error(error.message); else { load(); onChanged(); }
  };

  const setRole = async (target: string, role: string) => {
    const { error } = await supabase.rpc("set_conversation_member_role", { _conversation_id: conversation.conversation_id, _target_id: target, _role: role });
    if (error) toast.error(error.message); else load();
  };

  const remove = async (target: string, leaving = false) => {
    if (leaving && !window.confirm("Покинуть эту переписку?")) return;
    const { error } = await supabase.rpc("remove_conversation_member", { _conversation_id: conversation.conversation_id, _target_id: target });
    if (error) toast.error(error.message); else if (leaving) onLeft(); else { load(); onChanged(); }
  };

  const available = contacts.filter((contact) => !members.some((member) => member.user_id === contact.id));
  const canManage = canManageChat(conversation.role);
  const canInvite = canUseChatPermission(conversation.role, invitePermission);
  const canEditInfo = canUseChatPermission(conversation.role, infoPermission);
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-md max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>{conversation.title}</DialogTitle><DialogDescription>{conversation.description || "Участники и настройки переписки"}</DialogDescription></DialogHeader>
    {canEditInfo && <div className="space-y-3"><div className="flex items-center gap-3"><ChatAvatar path={avatarPath} name={conversation.title || "Cube"} className="h-12 w-12" />{canManage && <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer"><Camera size={16} />{uploading ? "Загружаем…" : "Изменить аватар"}<input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(event) => uploadAvatar(event.target.files?.[0])} /></label>}</div><div className="space-y-1"><Label>Название</Label><Input value={editTitle} maxLength={100} onChange={(event) => setEditTitle(event.target.value)} /></div><div className="space-y-1"><Label>Описание</Label><Textarea value={editDescription} maxLength={1000} onChange={(event) => setEditDescription(event.target.value)} /></div><Button size="sm" variant="secondary" onClick={saveDetails} disabled={!editTitle.trim()}>Сохранить информацию</Button></div>}
    {conversation.type === "community" && <div className="space-y-2"><ChatCover path={coverPath} name={conversation.title || "Cube"} />{canManage && <label className="inline-flex items-center gap-2 text-sm text-primary cursor-pointer"><Camera size={16} />Изменить обложку<input type="file" accept="image/*" aria-label="Обложка сообщества" className="hidden" disabled={uploading} onChange={(event) => uploadAvatar(event.target.files?.[0], true)} /></label>}</div>}
    {canManage && <div className="space-y-3 border-t border-border pt-4">{[{ label: "Кто может приглашать", value: invitePermission, set: setInvitePermission }, { label: "Кто может менять информацию", value: infoPermission, set: setInfoPermission }].map((setting) => <div className="space-y-1" key={setting.label}><Label>{setting.label}</Label><Select value={setting.value} onValueChange={setting.set}><SelectTrigger aria-label={setting.label}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="admins">Создатель и администраторы</SelectItem><SelectItem value="members">Все участники</SelectItem></SelectContent></Select></div>)}{conversation.type === "community" && <div className="space-y-1"><Label>Видимость сообщества</Label><Select value={isPublic ? "public" : "private"} onValueChange={(value) => setIsPublic(value === "public")}><SelectTrigger aria-label="Видимость сообщества"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="public">Публичное</SelectItem><SelectItem value="private">Закрытое</SelectItem></SelectContent></Select></div>}<Button variant="secondary" onClick={savePermissions} disabled={savingPermissions}>Сохранить права</Button></div>}
    {canInvite && <><Button variant="outline" onClick={invite}><Copy size={16} /> Пригласить по ссылке</Button><div className="space-y-2"><p className="text-sm font-medium">Добавить из контактов</p><div className="flex gap-2"><Select value={adding} onValueChange={setAdding}><SelectTrigger><SelectValue placeholder="Выберите контакт" /></SelectTrigger><SelectContent>{available.map((profile) => <SelectItem key={profile.id} value={profile.id}>{displayName(profile.username, profile.full_name)}</SelectItem>)}</SelectContent></Select><Button size="icon" onClick={add} disabled={!adding} aria-label="Добавить участника"><UserPlus size={17} /></Button></div></div></>}
    {conversation.type === "community" && ["owner", "admin", "moderator"].includes(conversation.role) && <CommunityJoinRequests conversationId={conversation.conversation_id} onChanged={onChanged} />}
    <div className="space-y-2"><p className="text-sm font-medium">Участники · {members.length}</p>{members.map((member) => { const profile = profiles[member.user_id]; return <div key={member.user_id} className="flex items-center gap-2 rounded-lg border border-border p-2"><ChatAvatar path={profile?.avatar_url} name={displayName(profile?.username, profile?.full_name)} className="h-8 w-8" /><div className="min-w-0 flex-1"><p className="text-sm truncate">{displayName(profile?.username, profile?.full_name)}</p><p className="text-xs text-muted-foreground">@{profile?.username || "…"}</p></div>{canManage && member.role !== "owner" && member.user_id !== userId ? <Select value={member.role} onValueChange={(role) => setRole(member.user_id, role)}><SelectTrigger className="w-28 h-8"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="member">Участник</SelectItem><SelectItem value="moderator">Модератор</SelectItem>{conversation.role === "owner" && <SelectItem value="admin">Админ</SelectItem>}</SelectContent></Select> : <span className="text-xs text-muted-foreground">{member.role === "owner" ? "Создатель" : member.role === "admin" ? "Админ" : member.role === "moderator" ? "Модератор" : "Участник"}</span>}{conversation.role === "owner" && member.role !== "owner" && <Button variant="ghost" size="sm" onClick={() => transferOwnership(member.user_id)}>Владелец</Button>}{canManage && member.role !== "owner" && member.user_id !== userId && <Button variant="ghost" size="sm" onClick={() => remove(member.user_id)}>Удалить</Button>}</div>; })}</div>
    {conversation.role !== "owner" && <Button variant="ghost" className="text-destructive" onClick={() => remove(userId, true)}><LogOut size={16} /> Покинуть</Button>}
  </DialogContent></Dialog>;
}
