import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Copy, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProfile } from "@/lib/chat/types";
import { ACTION_LABELS, NO_PERMISSIONS, PERMISSION_FIELDS, ROLE_LABELS, communityCan, type CommunityInfo, type CommunityPermissions } from "@/lib/chat/community";
import { displayName } from "@/lib/chat/utils";
import { ChatAvatar } from "./ChatAvatar";
import { CommunityJoinRequests } from "./CommunityJoinRequests";
import { toast } from "sonner";

interface Member { user_id: string; role: string; joined_at: string }
interface Props { open: boolean; onOpenChange: (open: boolean) => void; community: CommunityInfo; userId: string; onChanged: () => void; onDeleted: () => void }

const STAT_LABELS: [string, string][] = [
  ["subscribers", "Подписчиков"], ["new_subscribers_30d", "Новых за 30 дней"], ["staff", "В команде"],
  ["posts", "Публикаций"], ["views", "Просмотров"], ["reactions", "Реакций"],
];

/** Management panel. Every action is checked again by the database, so hidden tabs are not the protection. */
export function CommunityManage({ open, onOpenChange, community, userId, onChanged, onDeleted }: Props) {
  const queryClient = useQueryClient();
  const id = community.conversation_id;
  const isOwner = community.role === "owner";
  const can = (key: Parameters<typeof communityCan>[2]) => communityCan(community.role, community.permissions, key);
  const tabs = [
    can("appearance") && { id: "look", label: "Оформление" },
    isOwner && { id: "team", label: "Команда" },
    can("subscribers") && { id: "people", label: "Подписчики" },
    isOwner && { id: "stats", label: "Статистика" },
    isOwner && { id: "log", label: "Журнал" },
    isOwner && { id: "owner", label: "Создатель" },
  ].filter(Boolean) as { id: string; label: string }[];

  const [title, setTitle] = useState(community.title);
  const [description, setDescription] = useState(community.description);
  const [username, setUsername] = useState(community.username ?? "");
  const [isPublic, setIsPublic] = useState(community.is_public);
  const [saving, setSaving] = useState(false);
  const [appoint, setAppoint] = useState("");
  const [transferTo, setTransferTo] = useState("");
  const [confirm, setConfirm] = useState<"transfer" | "delete" | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle(community.title); setDescription(community.description); setUsername(community.username ?? ""); setIsPublic(community.is_public);
  }, [open, community.title, community.description, community.username, community.is_public]);

  const members = useQuery<{ rows: Member[]; profiles: Record<string, ChatProfile> }>({
    queryKey: ["community-members", id],
    enabled: open && (isOwner || can("subscribers")),
    queryFn: async () => {
      const { data, error } = await supabase.from("conversation_members").select("user_id,role,joined_at").eq("conversation_id", id).order("joined_at").limit(300);
      if (error) throw error;
      const rows = (data ?? []) as Member[];
      const { data: people } = await supabase.rpc("get_cube_profiles", { _ids: rows.map((row) => row.user_id) });
      return { rows, profiles: Object.fromEntries((people ?? []).map((person) => [person.id, person as ChatProfile])) };
    },
  });
  const permissions = useQuery<Record<string, CommunityPermissions>>({
    queryKey: ["community-permissions", id],
    enabled: open && isOwner,
    queryFn: async () => {
      const { data, error } = await supabase.from("community_permissions").select("*").eq("conversation_id", id);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((row) => [row.user_id, row as unknown as CommunityPermissions]));
    },
  });
  const stats = useQuery<Record<string, number>>({
    queryKey: ["community-stats", id],
    enabled: open && isOwner,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("community_stats", { _conversation_id: id });
      if (error) throw error;
      return data as unknown as Record<string, number>;
    },
  });
  const log = useQuery<{ id: string; actor_id: string; target_user_id: string | null; action: string; reason: string; created_at: string }[]>({
    queryKey: ["community-log", id],
    enabled: open && isOwner,
    queryFn: async () => {
      const { data, error } = await supabase.from("community_moderation").select("id,actor_id,target_user_id,action,reason,created_at").eq("conversation_id", id).order("created_at", { ascending: false }).limit(50);
      if (error) throw error;
      return data ?? [];
    },
  });

  const refresh = () => {
    for (const key of ["community-members", "community-permissions", "community-stats", "community-log"]) queryClient.invalidateQueries({ queryKey: [key, id] });
    onChanged();
  };
  const nameOf = (userId_: string | null) => {
    const person = userId_ ? members.data?.profiles[userId_] : null;
    return person ? displayName(person.username, person.full_name) : "Участник";
  };

  const saveLook = async () => {
    const handle = username.trim().replace(/^@+/, "").toLowerCase();
    if (handle && !/^[a-z0-9_]{3,32}$/.test(handle)) { toast.error("Username: 3–32 символа, латиница, цифры и _"); return; }
    setSaving(true);
    const base = await supabase.from("conversations").update({ title: title.trim(), description: description.trim(), ...(isOwner ? { is_public: isPublic } : {}) }).eq("id", id).select("id").maybeSingle();
    const extra = base.error || !base.data ? null : await supabase.from("communities").update({ username: handle || null }).eq("conversation_id", id).select("conversation_id").maybeSingle();
    setSaving(false);
    if (base.error || !base.data) { toast.error("Не удалось сохранить оформление"); return; }
    if (extra?.error) { toast.error(extra.error.code === "23505" ? "Этот username уже занят" : "Не удалось сохранить username"); return; }
    toast.success("Оформление сохранено"); refresh();
  };

  const uploadImage = async (file: File | undefined, kind: "avatar" | "cover") => {
    if (!file || !file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) { toast.error("Выберите изображение до 5 МБ"); return; }
    setSaving(true);
    const path = `conversation/${id}/${crypto.randomUUID()}.${file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg"}`;
    const upload = await supabase.storage.from("chat-avatars").upload(path, file, { contentType: file.type });
    const saved = upload.error ? null : kind === "cover"
      ? await supabase.from("communities").update({ cover_url: path }).eq("conversation_id", id).select("conversation_id").maybeSingle()
      : await supabase.from("conversations").update({ avatar_url: path }).eq("id", id).select("id").maybeSingle();
    setSaving(false);
    if (upload.error || saved?.error || !saved?.data) {
      if (!upload.error) await supabase.storage.from("chat-avatars").remove([path]);
      toast.error("Не удалось загрузить изображение"); return;
    }
    toast.success(kind === "cover" ? "Обложка обновлена" : "Аватар обновлён"); refresh();
  };

  const setStaff = async (target: string, role: string, next: CommunityPermissions) => {
    const { error } = await supabase.rpc("set_community_staff", { _conversation_id: id, _target_id: target, _role: role, _permissions: next as unknown as Record<string, boolean> });
    if (error) toast.error("Не удалось изменить полномочия"); else refresh();
  };

  const removeMember = async (target: string) => {
    const { error } = await supabase.rpc("remove_conversation_member", { _conversation_id: id, _target_id: target });
    if (error) toast.error("Не удалось удалить подписчика"); else { toast.success("Подписчик удалён"); refresh(); }
  };

  const invite = async () => {
    const { data: token, error } = await supabase.rpc("create_conversation_invite", { _conversation_id: id });
    if (error) { toast.error("Не удалось создать приглашение"); return; }
    try { await navigator.clipboard.writeText(`${window.location.origin}/?chat_invite=${token}`); toast.success("Ссылка-приглашение скопирована"); }
    catch { toast.error("Не удалось скопировать ссылку"); }
  };

  const runConfirmed = async () => {
    const action = confirm;
    setConfirm(null);
    if (action === "transfer" && transferTo) {
      const { error } = await supabase.rpc("transfer_conversation_ownership", { _conversation_id: id, _target_id: transferTo });
      if (error) { toast.error("Не удалось передать права"); return; }
      toast.success("Права создателя переданы"); setTransferTo(""); onOpenChange(false); refresh();
    }
    if (action === "delete") {
      const { error } = await supabase.rpc("delete_community", { _conversation_id: id });
      if (error) { toast.error("Не удалось удалить сообщество"); return; }
      toast.success("Сообщество удалено"); onOpenChange(false); onDeleted();
    }
  };

  const rows = members.data?.rows ?? [];
  const staff = rows.filter((row) => row.role === "admin" || row.role === "editor");
  const subscribers = rows.filter((row) => row.role !== "owner" && row.role !== "admin" && row.role !== "editor");
  const others = rows.filter((row) => row.user_id !== userId);

  const person = (row: Member, trailing: React.ReactNode) => (
    <div key={row.user_id} className="flex items-center gap-2 rounded-xl border border-border p-2">
      <ChatAvatar path={members.data?.profiles[row.user_id]?.avatar_url} name={nameOf(row.user_id)} className="h-8 w-8" />
      <div className="min-w-0 flex-1"><p className="truncate text-sm">{nameOf(row.user_id)}</p><p className="text-xs text-muted-foreground">{ROLE_LABELS[row.role] ?? row.role}</p></div>
      {trailing}
    </div>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="flex max-h-[88vh] max-w-md flex-col overflow-hidden" data-testid="community-manage-dialog">
          <DialogHeader><DialogTitle>Управление сообществом</DialogTitle><DialogDescription>{community.title} · {ROLE_LABELS[community.role ?? "member"]}</DialogDescription></DialogHeader>
          <Tabs defaultValue={tabs[0]?.id} className="flex min-h-0 flex-1 flex-col">
            <TabsList className="no-scrollbar h-auto w-full shrink-0 justify-start overflow-x-auto">
              {tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id} className="shrink-0 text-xs">{tab.label}</TabsTrigger>)}
            </TabsList>
            <div className="min-h-0 flex-1 overflow-y-auto pt-3">
              <TabsContent value="look" className="mt-0 space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <ChatAvatar path={community.avatar_url} name={community.title} className="h-14 w-14" />
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary"><Camera size={16} />Изменить аватар<input type="file" accept="image/*" aria-label="Аватар сообщества" className="hidden" disabled={saving} onChange={(event) => uploadImage(event.target.files?.[0], "avatar")} /></label>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-primary"><Camera size={16} />Изменить обложку<input type="file" accept="image/*" aria-label="Обложка сообщества" className="hidden" disabled={saving} onChange={(event) => uploadImage(event.target.files?.[0], "cover")} /></label>
                </div>
                <div className="space-y-1"><Label htmlFor="community-title">Название</Label><Input id="community-title" value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} /></div>
                <div className="space-y-1"><Label htmlFor="community-username">Username</Label><Input id="community-username" value={username} maxLength={33} autoCapitalize="none" placeholder="cube_news" onChange={(event) => setUsername(event.target.value)} /></div>
                <div className="space-y-1"><Label htmlFor="community-description">Описание</Label><Textarea id="community-description" value={description} maxLength={1000} onChange={(event) => setDescription(event.target.value)} /></div>
                {isOwner && (
                  <div className="space-y-1"><Label>Видимость</Label>
                    <Select value={isPublic ? "public" : "private"} onValueChange={(value) => setIsPublic(value === "public")}>
                      <SelectTrigger aria-label="Видимость сообщества"><SelectValue /></SelectTrigger>
                      <SelectContent><SelectItem value="public">Публичное — читать может любой</SelectItem><SelectItem value="private">Закрытое — только подписчики</SelectItem></SelectContent>
                    </Select>
                  </div>
                )}
                <Button onClick={saveLook} disabled={saving || !title.trim()}>Сохранить оформление</Button>
              </TabsContent>

              <TabsContent value="team" className="mt-0 space-y-3">
                <p className="text-xs leading-relaxed text-muted-foreground">Администратор или редактор может только то, что вы включили. Изменить или отозвать разрешения можно в любой момент.</p>
                {members.isLoading && <Skeleton className="h-16 rounded-xl" />}
                {staff.length === 0 && members.isSuccess && <p className="py-4 text-center text-sm text-muted-foreground">В команде пока никого нет.</p>}
                {staff.map((row) => {
                  const current = { ...NO_PERMISSIONS, ...(permissions.data?.[row.user_id] ?? {}) };
                  return (
                    <div key={row.user_id} className="space-y-2 rounded-2xl border border-border p-3" data-testid="staff-card">
                      <div className="flex items-center gap-2">
                        <ChatAvatar path={members.data?.profiles[row.user_id]?.avatar_url} name={nameOf(row.user_id)} className="h-8 w-8" />
                        <p className="min-w-0 flex-1 truncate text-sm font-medium">{nameOf(row.user_id)}</p>
                        <Select value={row.role} onValueChange={(role) => setStaff(row.user_id, role, current)}>
                          <SelectTrigger className="h-8 w-40" aria-label={`Роль: ${nameOf(row.user_id)}`}><SelectValue /></SelectTrigger>
                          <SelectContent><SelectItem value="admin">Администратор</SelectItem><SelectItem value="editor">Редактор</SelectItem><SelectItem value="member">Снять с должности</SelectItem></SelectContent>
                        </Select>
                      </div>
                      {PERMISSION_FIELDS.map((item) => (
                        <label key={item.field} className="flex items-center justify-between gap-3 text-sm">
                          <span>{item.label}</span>
                          <Switch checked={current[item.field]} aria-label={item.label} onCheckedChange={(value) => setStaff(row.user_id, row.role, { ...current, [item.field]: value })} />
                        </label>
                      ))}
                    </div>
                  );
                })}
                <div className="space-y-2 border-t border-border pt-3">
                  <Label>Назначить из подписчиков</Label>
                  <Select value={appoint} onValueChange={setAppoint}>
                    <SelectTrigger aria-label="Подписчик для назначения"><SelectValue placeholder={subscribers.length ? "Выберите подписчика" : "Подписчиков пока нет"} /></SelectTrigger>
                    <SelectContent>{subscribers.map((row) => <SelectItem key={row.user_id} value={row.user_id}>{nameOf(row.user_id)}</SelectItem>)}</SelectContent>
                  </Select>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="flex-1" disabled={!appoint} onClick={() => { setStaff(appoint, "admin", NO_PERMISSIONS); setAppoint(""); }}>Администратор</Button>
                    <Button variant="secondary" className="flex-1" disabled={!appoint} onClick={() => { setStaff(appoint, "editor", NO_PERMISSIONS); setAppoint(""); }}>Редактор</Button>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="people" className="mt-0 space-y-3">
                <Button variant="outline" onClick={invite}><Copy size={16} />Пригласить по ссылке</Button>
                <CommunityJoinRequests conversationId={id} onChanged={refresh} />
                <p className="text-sm font-medium">Подписчики · {subscribers.length}</p>
                {members.isLoading && <Skeleton className="h-12 rounded-xl" />}
                {members.isSuccess && subscribers.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Подписчиков пока нет.</p>}
                {subscribers.map((row) => person(row, row.user_id !== userId && <Button size="icon" variant="ghost" aria-label={`Удалить подписчика ${nameOf(row.user_id)}`} onClick={() => removeMember(row.user_id)}><Trash2 size={16} /></Button>))}
              </TabsContent>

              <TabsContent value="stats" className="mt-0">
                {stats.isLoading && <Skeleton className="h-24 rounded-xl" />}
                {stats.isError && <p className="text-sm text-muted-foreground">Не удалось загрузить статистику.</p>}
                {stats.data && <div className="grid grid-cols-2 gap-2" data-testid="community-stats">{STAT_LABELS.map(([key, label]) => <div key={key} className="rounded-2xl border border-border p-3"><p className="text-xl font-bold tabular-nums" data-stat={key}>{stats.data[key] ?? 0}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}</div>}
              </TabsContent>

              <TabsContent value="log" className="mt-0 space-y-2" data-testid="community-log">
                {log.isLoading && <Skeleton className="h-12 rounded-xl" />}
                {log.data?.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">Действий пока не было.</p>}
                {log.data?.map((entry) => (
                  <div key={entry.id} className="rounded-xl border border-border p-2.5 text-sm">
                    <p className="font-medium">{ACTION_LABELS[entry.action] ?? entry.action}{entry.target_user_id && entry.target_user_id !== entry.actor_id ? ` · ${nameOf(entry.target_user_id)}` : ""}</p>
                    <p className="text-xs text-muted-foreground">{nameOf(entry.actor_id)} · {new Date(entry.created_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                ))}
              </TabsContent>

              <TabsContent value="owner" className="mt-0 space-y-4">
                <div className="space-y-2">
                  <Label>Передать права создателя</Label>
                  <Select value={transferTo} onValueChange={setTransferTo}>
                    <SelectTrigger aria-label="Новый создатель"><SelectValue placeholder={others.length ? "Выберите участника" : "Других участников нет"} /></SelectTrigger>
                    <SelectContent>{others.map((row) => <SelectItem key={row.user_id} value={row.user_id}>{nameOf(row.user_id)}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button variant="secondary" disabled={!transferTo} onClick={() => setConfirm("transfer")}>Передать права</Button>
                  <p className="text-xs text-muted-foreground">Вы станете администратором без разрешений, пока новый создатель их не выдаст.</p>
                </div>
                <div className="space-y-2 border-t border-border pt-4">
                  <Button variant="destructive" onClick={() => setConfirm("delete")}><Trash2 size={16} />Удалить сообщество</Button>
                  <p className="text-xs text-muted-foreground">Публикации, реакции и список подписчиков будут удалены без возможности восстановления.</p>
                </div>
              </TabsContent>
            </div>
          </Tabs>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(next) => !next && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirm === "delete" ? "Удалить сообщество?" : "Передать права создателя?"}</AlertDialogTitle>
            <AlertDialogDescription>{confirm === "delete" ? "Это действие нельзя отменить." : `Новым создателем станет ${nameOf(transferTo)}. Вернуть права сможет только он.`}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Отмена</AlertDialogCancel><AlertDialogAction onClick={runConfirmed}>{confirm === "delete" ? "Удалить" : "Передать"}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
