import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Bell, BellOff, FileEdit, Info, Loader2, Lock, Megaphone, Pin, Plus, Trash2 } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import type { CubeMessage } from "@/lib/chat/types";
import { canEditPost, communityCan, type CommunityInfo, type PostStats } from "@/lib/chat/community";
import { ChatAvatar } from "./ChatAvatar";
import { PostCard } from "./PostCard";
import { PostComposer, type PostDraft } from "./PostComposer";
import { CommunityPage } from "./CommunityPage";
import { toast } from "sonner";

const POST_SELECT = "*,message_attachments(*),message_reactions(*),message_listings(position,listings(id,title,price,discount_price,photos,status))";
const PAGE = 20;

interface Props {
  conversationId: string;
  userId: string;
  onBack: () => void;
  /** The list of conversations should be read again (subscribed, new post, renamed). */
  onChanged: () => void;
  /** The reader is no longer in the community (left it or it was deleted). */
  onLeft: () => void;
  onOpenPeer?: (userId: string) => void;
}

export const communityKey = (id: string) => ["community", id];

/** A community is a channel: staff publish posts, subscribers read, react and vote. */
export function CommunityView({ conversationId, userId, onBack, onChanged, onLeft }: Props) {
  const queryClient = useQueryClient();
  const info = useQuery<CommunityInfo | null>({
    queryKey: communityKey(conversationId),
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_community", { _conversation_id: conversationId });
      if (error) throw error;
      return (data as unknown as CommunityInfo) ?? null;
    },
  });
  const community = info.data ?? null;
  const isMember = !!community?.role;
  const canRead = !!community && (isMember || community.is_public);
  const can = (key: Parameters<typeof communityCan>[2]) => communityCan(community?.role, community?.permissions, key);
  const canPost = can("post");

  const [posts, setPosts] = useState<CubeMessage[]>([]);
  const [stats, setStats] = useState<Record<string, PostStats>>({});
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [showPage, setShowPage] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [editing, setEditing] = useState<CubeMessage | null>(null);
  const [activeDraft, setActiveDraft] = useState<PostDraft | null>(null);
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [deleting, setDeleting] = useState<CubeMessage | null>(null);
  const [joining, setJoining] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickBottom = useRef(true);
  const prepend = useRef<{ height: number; top: number } | null>(null);
  const viewed = useRef(new Set<string>());

  const drafts = useQuery<PostDraft[]>({
    queryKey: ["community-drafts", conversationId, userId],
    enabled: canPost,
    queryFn: async () => {
      const { data, error } = await supabase.from("community_post_drafts").select("id,content,poll_question,poll_options,updated_at").eq("conversation_id", conversationId).eq("author_id", userId).order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as PostDraft[];
    },
  });

  const refreshStats = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const fresh = ids.filter((id) => !viewed.current.has(id));
    if (fresh.length) {
      fresh.forEach((id) => viewed.current.add(id));
      await supabase.rpc("record_post_views", { _message_ids: fresh });
    }
    const { data } = await supabase.rpc("community_post_stats", { _message_ids: ids });
    if (data) setStats((current) => ({ ...current, ...Object.fromEntries((data as unknown as { post_id: string; views: number; poll: PostStats["poll"] }[]).map((row) => [row.post_id, { views: Number(row.views), poll: row.poll }])) }));
  }, []);

  const load = useCallback(async (before?: string) => {
    if (!before) { setLoading(true); setFailed(false); }
    let request = supabase.from("messages").select(POST_SELECT).eq("conversation_id", conversationId).is("deleted_at", null).order("created_at", { ascending: false }).limit(PAGE + 1);
    if (before) request = request.lt("created_at", before);
    const { data, error } = await request;
    setLoading(false);
    if (error) { setFailed(true); return; }
    const rows = (data ?? []) as unknown as CubeMessage[];
    setHasMore(rows.length > PAGE);
    const page = rows.slice(0, PAGE).reverse();
    if (before && scrollRef.current) prepend.current = { height: scrollRef.current.scrollHeight, top: scrollRef.current.scrollTop };
    setPosts((current) => before ? [...page, ...current] : page);
    refreshStats(page.map((post) => post.id));
  }, [conversationId, refreshStats]);

  const refreshPost = useCallback(async (id: string) => {
    const { data } = await supabase.from("messages").select(POST_SELECT).eq("id", id).maybeSingle();
    const post = data as unknown as CubeMessage | null;
    setPosts((current) => {
      if (!post || post.deleted_at) return current.filter((item) => item.id !== id);
      if (current.some((item) => item.id === id)) return current.map((item) => item.id === id ? post : item);
      return [...current, post].sort((a, b) => a.created_at.localeCompare(b.created_at));
    });
    if (post && !post.deleted_at) refreshStats([id]);
  }, [refreshStats]);

  // Posts, edits and deletions arrive as row changes; reactions, votes and late files as a small private signal.
  useEffect(() => {
    if (!canRead) { setLoading(false); setPosts([]); return; }
    stickBottom.current = true;
    viewed.current = new Set();
    load();
    const timers = new Map<string, number>();
    const soon = (id: string) => {
      window.clearTimeout(timers.get(id));
      timers.set(id, window.setTimeout(() => refreshPost(id), 150));
    };
    const rows = supabase.channel(`community-posts-${conversationId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => { soon(payload.new.id as string); onChanged(); })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `conversation_id=eq.${conversationId}` }, (payload) => soon(payload.new.id as string))
      .subscribe();
    const bell = supabase.channel(`community:${conversationId}`, { config: { private: true } })
      .on("broadcast", { event: "post_changed" }, ({ payload }) => { if (payload?.message_id) soon(payload.message_id as string); })
      .subscribe();
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      supabase.removeChannel(rows); supabase.removeChannel(bell);
    };
  }, [conversationId, canRead, load, refreshPost, onChanged]);

  useEffect(() => {
    if (isMember) supabase.rpc("mark_conversation_read", { _conversation_id: conversationId, _mark_read: true }).then(() => onChanged());
  }, [conversationId, isMember, posts.length, onChanged]);

  useLayoutEffect(() => {
    const area = scrollRef.current;
    if (!area) return;
    if (prepend.current) {
      area.scrollTop = prepend.current.top + area.scrollHeight - prepend.current.height;
      prepend.current = null;
    } else if (stickBottom.current) area.scrollTop = area.scrollHeight;
  }, [posts, showPage]);

  const reloadInfo = () => queryClient.invalidateQueries({ queryKey: communityKey(conversationId) });

  // Subscribers come and go while the feed is open, so the page always opens with fresh numbers.
  useEffect(() => { if (showPage) queryClient.invalidateQueries({ queryKey: communityKey(conversationId) }); }, [showPage, conversationId, queryClient]);

  const react = async (post: CubeMessage, emoji: string) => {
    const mine = post.message_reactions?.find((reaction) => reaction.user_id === userId)?.emoji;
    const others = (post.message_reactions ?? []).filter((reaction) => reaction.user_id !== userId);
    setPosts((current) => current.map((item) => item.id === post.id ? { ...item, message_reactions: mine === emoji ? others : [...others, { message_id: post.id, user_id: userId, emoji }] } : item));
    const { error } = mine === emoji
      ? await supabase.from("message_reactions").delete().eq("message_id", post.id).eq("user_id", userId)
      : await supabase.from("message_reactions").insert({ message_id: post.id, user_id: userId, emoji });
    if (error) toast.error("Не удалось сохранить реакцию");
    refreshPost(post.id);
  };

  const vote = async (postId: string, optionId: string) => {
    const { error } = await supabase.rpc("vote_community_poll", { _option_id: optionId });
    if (error) toast.error("Не удалось проголосовать");
    refreshStats([postId]);
  };

  const pin = async (post: CubeMessage) => {
    const { error } = await supabase.rpc("toggle_cube_message_pin", { _message_id: post.id, _pinned: !post.is_pinned });
    if (error) toast.error("Не удалось изменить закрепление"); else refreshPost(post.id);
  };

  const remove = async () => {
    const post = deleting;
    setDeleting(null);
    if (!post) return;
    const { error } = await supabase.rpc("delete_cube_message", { _message_id: post.id });
    if (error) { toast.error("Не удалось удалить публикацию"); return; }
    setPosts((current) => current.filter((item) => item.id !== post.id));
    toast.success("Публикация удалена"); onChanged();
  };

  const subscribe = async () => {
    if (!community) return;
    setJoining(true);
    const { error } = community.is_public
      ? await supabase.rpc("join_public_community", { _conversation_id: conversationId })
      : await supabase.rpc("request_community_join", { _conversation_id: conversationId });
    setJoining(false);
    if (error) { toast.error("Не удалось подписаться"); return; }
    toast.success(community.is_public ? "Вы подписались" : "Заявка отправлена");
    await reloadInfo(); onChanged();
  };

  const toggleMute = async () => {
    if (!community) return;
    const { error } = await supabase.rpc("set_conversation_muted", { _conversation_id: conversationId, _muted: !community.muted });
    if (error) { toast.error("Не удалось изменить уведомления"); return; }
    toast.success(community.muted ? "Уведомления включены" : "Уведомления отключены");
    reloadInfo();
  };

  const removeDraft = async (id: string) => {
    const { error } = await supabase.from("community_post_drafts").delete().eq("id", id);
    if (error) toast.error("Не удалось удалить черновик"); else drafts.refetch();
  };

  if (info.isLoading) return <section className="flex h-full min-h-0 flex-col gap-3 bg-background p-4"><Skeleton className="h-12 rounded-2xl" /><Skeleton className="h-40 rounded-2xl" /><Skeleton className="h-40 rounded-2xl" /></section>;
  if (info.isError || !community) return (
    <section className="flex h-full min-h-0 flex-col items-center justify-center gap-3 bg-background p-6 text-center">
      <p className="text-sm text-muted-foreground">{info.isError ? "Не удалось загрузить сообщество." : "Сообщество не найдено или удалено."}</p>
      <div className="flex gap-2">
        {info.isError && <Button variant="secondary" onClick={() => info.refetch()}>Повторить</Button>}
        <Button variant="ghost" onClick={onBack}>Назад</Button>
      </div>
    </section>
  );

  if (showPage) return (
    <CommunityPage
      community={community} userId={userId} posts={posts} joining={joining}
      onBack={() => setShowPage(false)} onSubscribe={subscribe} onToggleMute={toggleMute}
      onChanged={() => { reloadInfo(); onChanged(); }} onLeft={onLeft}
      onOpenPost={(id) => { setShowPage(false); window.setTimeout(() => document.getElementById(`post-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80); }}
    />
  );

  const pinned = posts.filter((post) => post.is_pinned);
  const lastPinned = pinned[pinned.length - 1];

  return (
    <section className="relative flex h-full min-h-0 flex-col bg-background" data-testid="community-view">
      <header className="flex shrink-0 items-center gap-2 border-b border-border bg-card/70 px-3 py-3 backdrop-blur-xl">
        <Button variant="ghost" size="icon" onClick={onBack} aria-label="Назад к чатам"><ArrowLeft size={20} /></Button>
        <button type="button" onClick={() => setShowPage(true)} className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label="Открыть страницу сообщества" data-testid="community-open-page">
          <ChatAvatar path={community.avatar_url} name={community.title} fallbackClassName="bg-primary/10 text-primary" />
          <span className="min-w-0">
            <span className="block truncate font-semibold">{community.title}</span>
            <span className="block truncate text-xs text-muted-foreground">Подписчиков: {community.subscribers}</span>
          </span>
        </button>
        <Button variant="ghost" size="icon" onClick={() => setShowPage(true)} aria-label="О сообществе"><Info size={18} /></Button>
      </header>

      {lastPinned && (
        <button type="button" onClick={() => document.getElementById(`post-${lastPinned.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })} className="flex shrink-0 items-center gap-2 border-b border-border bg-secondary/60 px-4 py-2 text-left text-xs">
          <Pin size={13} className="shrink-0 text-primary" /><span className="truncate">{lastPinned.content || "Закреплённая публикация"}</span>
        </button>
      )}

      <div className="chat-pattern min-h-0 flex-1">
        <div
          ref={scrollRef} data-testid="community-feed"
          onScroll={(event) => { const area = event.currentTarget; stickBottom.current = area.scrollHeight - area.scrollTop - area.clientHeight <= 64; }}
          className="h-full space-y-3 overflow-y-auto overscroll-contain px-3 py-4"
        >
          <div className="mx-auto max-w-xl space-y-3">
            {!canRead && (
              <div className="card-glass space-y-2 p-6 text-center">
                <Lock className="mx-auto text-muted-foreground" />
                <p className="text-sm font-medium">Закрытое сообщество</p>
                <p className="text-sm text-muted-foreground">Публикации видны только подписчикам. Отправьте заявку — её рассмотрит команда сообщества.</p>
              </div>
            )}
            {canRead && hasMore && <div className="text-center"><Button variant="ghost" size="sm" onClick={() => posts[0] && load(posts[0].created_at)}>Показать предыдущие</Button></div>}
            {canRead && loading && <div className="flex justify-center py-10"><Loader2 className="animate-spin text-muted-foreground" /></div>}
            {canRead && failed && <div className="card-glass space-y-3 p-5 text-center"><p className="text-sm">Не удалось загрузить публикации.</p><Button variant="secondary" onClick={() => load()}>Повторить</Button></div>}
            {canRead && !loading && !failed && posts.length === 0 && (
              <div className="py-16 text-center">
                <Megaphone className="mx-auto mb-3 text-muted-foreground" />
                <p className="text-sm font-medium">Публикаций пока нет</p>
                <p className="mt-1 text-sm text-muted-foreground">{canPost ? "Создайте первую публикацию для подписчиков." : "Новые публикации появятся здесь."}</p>
              </div>
            )}
            {posts.map((post) => (
              <PostCard
                key={post.id} post={post} stats={stats[post.id]} userId={userId}
                communityTitle={community.title} communityAvatar={community.avatar_url}
                canInteract={isMember}
                canEdit={canEditPost(community.role, community.permissions, post.sender_id === userId)}
                canDelete={can("delete")} canPin={can("pin")}
                onReact={react} onVote={(optionId) => vote(post.id, optionId)}
                onEdit={(target) => { setEditing(target); setActiveDraft(null); setComposerOpen(true); }}
                onDelete={setDeleting} onPin={pin}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Subscribers never get a message field: only staff with the permission can publish. */}
      <footer className="flex shrink-0 items-center gap-2 border-t border-border bg-card/70 px-3 py-3" data-testid="community-actions">
        {canPost ? (
          <>
            <Button className="flex-1" onClick={() => { setEditing(null); setActiveDraft(null); setComposerOpen(true); }}><Plus size={17} />Новая публикация</Button>
            <Button variant="secondary" onClick={() => setDraftsOpen(true)}><FileEdit size={16} />Черновики{drafts.data?.length ? ` · ${drafts.data.length}` : ""}</Button>
          </>
        ) : isMember ? (
          <>
            <Button variant="secondary" className="flex-1" onClick={toggleMute}>{community.muted ? <BellOff size={16} /> : <Bell size={16} />}{community.muted ? "Уведомления выключены" : "Уведомления включены"}</Button>
            <Button variant="ghost" onClick={() => setShowPage(true)}><Info size={16} />О сообществе</Button>
          </>
        ) : (
          <Button className="flex-1" onClick={subscribe} disabled={joining || community.request_status === "pending"}>
            {community.is_public ? "Подписаться" : community.request_status === "pending" ? "Заявка отправлена" : "Подать заявку"}
          </Button>
        )}
      </footer>

      <PostComposer
        open={composerOpen} onOpenChange={setComposerOpen} conversationId={conversationId} userId={userId}
        communityTitle={community.title} communityAvatar={community.avatar_url} editing={editing} draft={activeDraft}
        onPublished={(id) => { stickBottom.current = !editing; refreshPost(id); onChanged(); }}
        onDraftsChanged={() => drafts.refetch()}
      />

      <Dialog open={draftsOpen} onOpenChange={setDraftsOpen}>
        <DialogContent className="max-h-[80vh] max-w-md overflow-y-auto">
          <DialogHeader><DialogTitle>Черновики</DialogTitle><DialogDescription>Видны только вам. Файлы добавляются при публикации.</DialogDescription></DialogHeader>
          {drafts.isLoading && <Skeleton className="h-16 rounded-xl" />}
          {drafts.data?.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Черновиков нет.</p>}
          {drafts.data?.map((draft) => (
            <div key={draft.id} className="flex items-center gap-2 rounded-xl border border-border p-3" data-testid="post-draft">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => { setEditing(null); setActiveDraft(draft); setDraftsOpen(false); setComposerOpen(true); }}>
                <span className="block truncate text-sm">{draft.content || draft.poll_question || "Без текста"}</span>
                <span className="text-xs text-muted-foreground">{new Date(draft.updated_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}{draft.poll_question ? " · опрос" : ""}</span>
              </button>
              <Button size="icon" variant="ghost" aria-label="Удалить черновик" onClick={() => removeDraft(draft.id)}><Trash2 size={16} /></Button>
            </div>
          ))}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleting} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Удалить публикацию?</AlertDialogTitle><AlertDialogDescription>Она исчезнет у всех подписчиков. Вернуть её будет нельзя.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Отмена</AlertDialogCancel><AlertDialogAction onClick={remove}>Удалить</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
