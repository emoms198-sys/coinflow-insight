import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowLeft, Ban, Bell, BellOff, Flag, Image as ImageIcon, MessageCircle, Users } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useSignedUrl } from "@/hooks/useSignedUrl";
import { displayName } from "@/lib/chat/utils";
import { PROFILE_COVERS } from "@/lib/profile/covers";
import { PhotoViewer } from "@/components/PhotoViewer";
import { ChatAvatar } from "./ChatAvatar";
import { ReportDialog } from "./ReportDialog";
import { toast } from "sonner";

export interface PublicProfile {
  id: string;
  username: string | null;
  full_name: string | null;
  bio: string;
  avatar_url: string | null;
  cover_id: string | null;
  last_seen_at: string | null;
  is_contact: boolean;
  is_blocked: boolean;
  can_message: boolean;
  communities: { conversation_id: string; title: string; avatar_url: string | null }[] | null;
}

interface Props {
  peerId: string;
  userId: string;
  /** The direct chat this profile was opened from, when there is one. */
  conversationId?: string;
  onBack: () => void;
  onMessage: (peerId: string) => void;
  onOpenCommunity?: (conversationId: string) => void;
}

function lastSeen(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Date.now() - date.getTime() < 3 * 60_000) return "в сети";
  return `был(а) ${date.toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`;
}

/** Public profile of another person: only what their privacy settings allow, never their Cube records. */
export function PeerProfile({ peerId, userId, conversationId, onBack, onMessage, onOpenCommunity }: Props) {
  const queryClient = useQueryClient();
  const key = ["peer-profile", peerId];
  const profile = useQuery<PublicProfile | null>({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_cube_public_profile", { _user_id: peerId });
      if (error) throw error;
      return (data as unknown as PublicProfile) ?? null;
    },
  });
  const muted = useQuery<boolean>({
    queryKey: ["conversation-muted", conversationId, userId],
    enabled: !!conversationId,
    queryFn: async () => {
      const { data, error } = await supabase.from("conversation_members").select("muted").eq("conversation_id", conversationId!).eq("user_id", userId).maybeSingle();
      if (error) throw error;
      return !!data?.muted;
    },
  });
  const [photoOpen, setPhotoOpen] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [reporting, setReporting] = useState(false);
  const data = profile.data;
  const avatarUrl = useSignedUrl("chat-avatars", data?.avatar_url);
  const cover = data?.cover_id ? PROFILE_COVERS.find((item) => item.id === data.cover_id) : undefined;
  const name = displayName(data?.username, data?.full_name);

  useEffect(() => { setPhotoOpen(false); }, [peerId]);

  const toggleMute = async () => {
    if (!conversationId) return;
    const next = !muted.data;
    const { error } = await supabase.rpc("set_conversation_muted", { _conversation_id: conversationId, _muted: next });
    if (error) { toast.error("Не удалось изменить уведомления"); return; }
    queryClient.setQueryData(["conversation-muted", conversationId, userId], next);
    toast.success(next ? "Уведомления отключены" : "Уведомления включены");
  };

  const block = async () => {
    setConfirmBlock(false);
    const { error } = await supabase.rpc("block_cube_user", { _blocked_id: peerId });
    if (error) toast.error("Не удалось заблокировать пользователя");
    else { toast.success("Пользователь заблокирован"); queryClient.invalidateQueries({ queryKey: key }); }
  };

  const unblock = async () => {
    const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", userId).eq("blocked_id", peerId);
    if (error) toast.error("Не удалось снять блокировку");
    else { toast.success("Блокировка снята"); queryClient.invalidateQueries({ queryKey: key }); }
  };

  const report = async (reason: string) => {
    const { error } = await supabase.from("chat_reports").insert({ reporter_id: userId, reported_user_id: peerId, reason });
    if (error) toast.error("Не удалось отправить жалобу");
    else { toast.success("Жалоба отправлена"); setReporting(false); }
  };

  const actions = data ? [
    { id: "message", icon: MessageCircle, label: "Написать сообщение", onClick: () => onMessage(peerId), disabled: !conversationId && !data.can_message, primary: true },
    { id: "photo", icon: ImageIcon, label: "Фотография профиля", onClick: () => setPhotoOpen(true), disabled: !avatarUrl },
    ...(conversationId ? [{ id: "mute", icon: muted.data ? BellOff : Bell, label: muted.data ? "Включить уведомления" : "Отключить уведомления", onClick: toggleMute, disabled: muted.isLoading }] : []),
    data.is_blocked
      ? { id: "unblock", icon: Ban, label: "Разблокировать", onClick: unblock }
      : { id: "block", icon: Ban, label: "Заблокировать пользователя", onClick: () => setConfirmBlock(true), danger: true },
    { id: "report", icon: Flag, label: "Пожаловаться на пользователя", onClick: () => setReporting(true), danger: true },
  ] : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}
      className="absolute inset-0 z-30 overflow-y-auto bg-background" data-testid="peer-profile"
    >
      <div className="mx-auto max-w-md pb-10">
        <div className="relative overflow-hidden rounded-b-[2rem] shadow-2xl">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/40 via-photo to-photo" />
          {cover && <img src={cover.src} alt="" data-testid="peer-cover" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-b from-photo/60 via-photo/25 to-photo/90" />
          <div className="relative px-5 pb-6 pt-6 text-photo-foreground">
            <button type="button" onClick={onBack} aria-label="Назад к переписке" className="photo-glass grid h-10 w-10 place-items-center rounded-full">
              <ArrowLeft size={18} />
            </button>
            <div className="mt-10 flex items-end gap-4">
              <button type="button" onClick={() => avatarUrl && setPhotoOpen(true)} disabled={!avatarUrl} aria-label="Открыть фотографию профиля" className="relative shrink-0 rounded-full">
                <span className="absolute -inset-1 rounded-full bg-gradient-to-br from-primary via-gold/70 to-primary/40 opacity-90 blur-[2px]" />
                <ChatAvatar path={data?.avatar_url} name={name} className="relative h-24 w-24 border-2 border-photo-foreground/80" fallbackClassName="bg-photo text-3xl font-semibold text-photo-foreground" />
              </button>
              <div className="min-w-0 flex-1 pb-1">
                {profile.isLoading ? <Skeleton className="h-7 w-40 bg-photo-foreground/20" /> : <h1 className="truncate text-2xl font-bold leading-tight" data-testid="peer-name">{data ? name : "Профиль недоступен"}</h1>}
                {data?.username && <p className="truncate text-sm text-photo-foreground/80" data-testid="peer-username">@{data.username}</p>}
                {data && lastSeen(data.last_seen_at) && <p className="mt-0.5 text-xs text-photo-foreground/65">{lastSeen(data.last_seen_at)}</p>}
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-5 pt-5">
          {profile.isError && (
            <div className="card-glass flex items-center justify-between gap-3 p-4">
              <p className="text-sm">Не удалось загрузить профиль.</p>
              <Button size="sm" variant="secondary" onClick={() => profile.refetch()}>Повторить</Button>
            </div>
          )}
          {profile.isSuccess && !data && <div className="card-glass p-5 text-center text-sm text-muted-foreground">Этот профиль скрыт настройками приватности.</div>}

          {data && (
            <>
              <section className="card-glass p-4">
                <h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">О себе</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground" data-testid="peer-bio">{data.bio || "Описание не заполнено."}</p>
              </section>

              <section className="card-glass divide-y divide-border overflow-hidden" data-testid="peer-actions">
                {actions.map((action) => (
                  <button
                    key={action.id} type="button" onClick={action.onClick} disabled={action.disabled}
                    className={`flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm transition-colors hover:bg-secondary/50 disabled:opacity-40 ${action.danger ? "text-destructive" : "text-foreground"}`}
                  >
                    <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${action.primary ? "bg-primary text-primary-foreground" : action.danger ? "bg-destructive/10" : "bg-primary/10 text-primary"}`}><action.icon size={17} /></span>
                    <span className="font-medium">{action.label}</span>
                  </button>
                ))}
              </section>

              <section className="card-glass p-4" data-testid="peer-communities">
                <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"><Users size={13} />Общие сообщества</h2>
                {data.communities === null ? (
                  <p className="mt-2 text-sm text-muted-foreground">Скрыто настройками приватности.</p>
                ) : data.communities.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">Общих сообществ пока нет.</p>
                ) : (
                  <div className="mt-2 space-y-1">
                    {data.communities.map((community) => (
                      <button key={community.conversation_id} type="button" onClick={() => onOpenCommunity?.(community.conversation_id)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-secondary/50">
                        <ChatAvatar path={community.avatar_url} name={community.title} className="h-9 w-9" fallbackClassName="bg-primary/10 text-primary" />
                        <span className="truncate text-sm font-medium">{community.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      <PhotoViewer src={photoOpen ? avatarUrl : null} alt={`Фотография профиля: ${name}`} onClose={() => setPhotoOpen(false)} />
      <ReportDialog open={reporting} onOpenChange={setReporting} title="Пожаловаться на пользователя" onSubmit={report} />
      <AlertDialog open={confirmBlock} onOpenChange={setConfirmBlock}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Заблокировать пользователя?</AlertDialogTitle>
            <AlertDialogDescription>Он не сможет писать вам и приглашать вас. Вы удалите друг друга из контактов.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Отмена</AlertDialogCancel>
            <AlertDialogAction onClick={block}>Заблокировать</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
