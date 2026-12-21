import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Bell, BellOff, CalendarDays, Link2, LogOut, Settings2, Share2, UserPlus, Users } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useSignedUrl } from "@/hooks/useSignedUrl";
import type { CubeMessage, MessageAttachment } from "@/lib/chat/types";
import { communityCan, extractLinks, hasCommunityPanel, type CommunityInfo } from "@/lib/chat/community";
import { PhotoViewer } from "@/components/PhotoViewer";
import { AttachmentView } from "./AttachmentView";
import { ChatAvatar } from "./ChatAvatar";
import { CommunityManage } from "./CommunityManage";
import { toast } from "sonner";

interface Props {
  community: CommunityInfo;
  userId: string;
  posts: CubeMessage[];
  joining: boolean;
  onBack: () => void;
  onSubscribe: () => void;
  onToggleMute: () => void;
  onChanged: () => void;
  onLeft: () => void;
  onOpenPost: (id: string) => void;
}

type Tab = "posts" | "photos" | "videos" | "files" | "links";
const TABS: { id: Tab; label: string }[] = [
  { id: "posts", label: "Публикации" }, { id: "photos", label: "Фото" }, { id: "videos", label: "Видео" },
  { id: "files", label: "Файлы" }, { id: "links", label: "Ссылки" },
];

interface Material { id: string; content: string; created_at: string; message_attachments: MessageAttachment[] }

export function CommunityPage({ community, userId, posts, joining, onBack, onSubscribe, onToggleMute, onChanged, onLeft, onOpenPost }: Props) {
  const [tab, setTab] = useState<Tab>("posts");
  const [manageOpen, setManageOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const coverUrl = useSignedUrl("chat-avatars", community.cover_url);
  const avatarUrl = useSignedUrl("chat-avatars", community.avatar_url);
  const isMember = !!community.role;
  const isOwner = community.role === "owner";
  const canRead = isMember || community.is_public;
  const hasPanel = hasCommunityPanel(community.role, community.permissions);

  const materials = useQuery<Material[]>({
    queryKey: ["community-materials", community.conversation_id, posts.length],
    enabled: canRead,
    queryFn: async () => {
      const { data, error } = await supabase.from("messages").select("id,content,created_at,message_attachments(*)").eq("conversation_id", community.conversation_id).is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as Material[];
    },
  });
  const rows = materials.data ?? [];
  const attachments = rows.flatMap((row) => row.message_attachments ?? []);
  const photos = attachments.filter((item) => item.mime_type.startsWith("image/"));
  const videos = attachments.filter((item) => item.mime_type.startsWith("video/"));
  const files = attachments.filter((item) => !/^(image|video)\//.test(item.mime_type));
  const links = rows.flatMap((row) => extractLinks(row.content).map((url) => ({ url, postId: row.id })));
  const counts: Record<Tab, number> = { posts: rows.length, photos: photos.length, videos: videos.length, files: files.length, links: links.length };

  const share = async () => {
    let url = `${window.location.origin}/?community=${community.conversation_id}`;
    if (!community.is_public) {
      if (!communityCan(community.role, community.permissions, "subscribers")) { toast.info("Сообщество закрытое: приглашать в него может только его команда."); return; }
      const { data: token, error } = await supabase.rpc("create_conversation_invite", { _conversation_id: community.conversation_id });
      if (error) { toast.error("Не удалось создать приглашение"); return; }
      url = `${window.location.origin}/?chat_invite=${token}`;
    }
    if (navigator.share) {
      try { await navigator.share({ title: community.title, text: `Сообщество «${community.title}» в Cube`, url }); return; }
      catch (error) { if ((error as Error).name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); toast.success("Ссылка на сообщество скопирована"); }
    catch { toast.error("Не удалось скопировать ссылку"); }
  };

  const leave = async () => {
    setConfirmLeave(false);
    const { error } = await supabase.rpc("remove_conversation_member", { _conversation_id: community.conversation_id, _target_id: userId });
    if (error) { toast.error("Не удалось покинуть сообщество"); return; }
    toast.success("Вы покинули сообщество");
    onLeft();
  };

  return (
    <section className="h-full min-h-0 overflow-y-auto bg-background" data-testid="community-page">
      <div className="mx-auto max-w-xl pb-10">
        <div className="relative overflow-hidden rounded-b-[2rem] shadow-2xl">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/40 via-photo to-photo" />
          {coverUrl && <img src={coverUrl} alt="" data-testid="community-cover" className="absolute inset-0 h-full w-full object-cover" />}
          <div className="absolute inset-0 bg-gradient-to-b from-photo/60 via-photo/25 to-photo/90" />
          <div className="relative px-5 pb-6 pt-6 text-photo-foreground">
            <div className="flex items-center justify-between">
              <button type="button" onClick={onBack} aria-label="Назад к публикациям" className="photo-glass grid h-10 w-10 place-items-center rounded-full"><ArrowLeft size={18} /></button>
              {hasPanel && <button type="button" onClick={() => setManageOpen(true)} className="photo-glass inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium" data-testid="community-manage"><Settings2 size={16} />Управление</button>}
            </div>
            <div className="mt-10 flex items-end gap-4">
              <button type="button" disabled={!avatarUrl} onClick={() => setPhotoOpen(true)} aria-label="Открыть аватар сообщества" className="shrink-0 rounded-full">
                <ChatAvatar path={community.avatar_url} name={community.title} className="h-20 w-20 border-2 border-photo-foreground/80" fallbackClassName="bg-photo text-2xl font-semibold text-photo-foreground" />
              </button>
              <div className="min-w-0 flex-1 pb-1">
                <h1 className="truncate text-2xl font-bold leading-tight" data-testid="community-title">{community.title}</h1>
                {community.username && <p className="truncate text-sm text-photo-foreground/80" data-testid="community-username">@{community.username}</p>}
                <p className="mt-0.5 text-xs text-photo-foreground/65">{community.is_public ? "Публичное сообщество" : "Закрытое сообщество"}</p>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="photo-glass rounded-2xl px-3 py-2.5"><Users size={14} className="text-gold" /><p className="mt-1 text-lg font-bold tabular-nums leading-none" data-testid="community-subscribers">{community.subscribers}</p><p className="mt-1 text-[10px] text-photo-foreground/70">подписчиков</p></div>
              <div className="photo-glass rounded-2xl px-3 py-2.5"><CalendarDays size={14} className="text-gold" /><p className="mt-1 text-sm font-semibold leading-tight">{new Date(community.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}</p><p className="mt-1 text-[10px] text-photo-foreground/70">дата создания</p></div>
            </div>
          </div>
        </div>

        <div className="space-y-4 px-5 pt-5">
          {community.description && <section className="card-glass p-4"><h2 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Описание</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{community.description}</p></section>}

          <div className="grid grid-cols-2 gap-2" data-testid="community-page-actions">
            {!isMember && <Button className="col-span-2" onClick={onSubscribe} disabled={joining || community.request_status === "pending"}><UserPlus size={16} />{community.is_public ? "Подписаться" : community.request_status === "pending" ? "Заявка отправлена" : "Подать заявку"}</Button>}
            <Button variant="secondary" onClick={share}><Share2 size={16} />Поделиться</Button>
            {isMember && <Button variant="secondary" onClick={onToggleMute} aria-label={community.muted ? "Включить уведомления" : "Отключить уведомления"}>{community.muted ? <BellOff size={16} /> : <Bell size={16} />}{community.muted ? "Уведомления выкл." : "Уведомления вкл."}</Button>}
            {isMember && !isOwner && <Button variant="ghost" className="col-span-2 text-destructive" onClick={() => setConfirmLeave(true)}><LogOut size={16} />Покинуть сообщество</Button>}
          </div>
          {isOwner && <p className="text-xs leading-relaxed text-muted-foreground">Создатель не может покинуть сообщество. Сначала передайте права собственности или удалите сообщество — это делается в «Управлении».</p>}

          {canRead && (
            <section className="space-y-3">
              <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-secondary/50 p-1">
                {TABS.map((item) => (
                  <button key={item.id} type="button" aria-pressed={tab === item.id} onClick={() => setTab(item.id)} className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${tab === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
                    {item.label} · {counts[item.id]}
                  </button>
                ))}
              </div>
              {materials.isLoading && <Skeleton className="h-24 rounded-2xl" />}
              {materials.isError && <div className="card-glass space-y-3 p-4 text-center"><p className="text-sm">Не удалось загрузить материалы.</p><Button variant="secondary" size="sm" onClick={() => materials.refetch()}>Повторить</Button></div>}
              {materials.isSuccess && counts[tab] === 0 && <p className="py-8 text-center text-sm text-muted-foreground">Здесь пока пусто.</p>}
              {tab === "posts" && rows.map((row) => (
                <button key={row.id} type="button" onClick={() => onOpenPost(row.id)} className="card-glass block w-full p-3 text-left">
                  <p className="line-clamp-2 text-sm [overflow-wrap:anywhere]">{row.content || (row.message_attachments?.length ? "Публикация с вложениями" : "Публикация")}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{new Date(row.created_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p>
                </button>
              ))}
              {tab === "photos" && <div className="grid grid-cols-3 gap-1.5">{photos.map((item) => <AttachmentView key={item.id} attachment={item} compact />)}</div>}
              {tab === "videos" && <div className="grid grid-cols-2 gap-1.5">{videos.map((item) => <AttachmentView key={item.id} attachment={item} compact />)}</div>}
              {tab === "files" && <div className="space-y-2">{files.map((item) => <div key={item.id} className="card-glass p-2"><AttachmentView attachment={item} /></div>)}</div>}
              {tab === "links" && links.map((link, index) => (
                <a key={`${link.url}-${index}`} href={link.url} target="_blank" rel="noopener noreferrer" className="card-glass flex items-center gap-3 p-3 text-sm text-primary">
                  <Link2 size={16} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{link.url}</span>
                </a>
              ))}
            </section>
          )}
        </div>
      </div>

      <PhotoViewer src={photoOpen ? avatarUrl : null} alt={`Аватар сообщества ${community.title}`} onClose={() => setPhotoOpen(false)} />
      {hasPanel && <CommunityManage open={manageOpen} onOpenChange={setManageOpen} community={community} userId={userId} onChanged={onChanged} onDeleted={onLeft} />}
      <AlertDialog open={confirmLeave} onOpenChange={setConfirmLeave}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Покинуть сообщество?</AlertDialogTitle><AlertDialogDescription>Публикации перестанут приходить. Подписаться снова можно в любой момент.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Отмена</AlertDialogCancel><AlertDialogAction onClick={leave}>Покинуть</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
