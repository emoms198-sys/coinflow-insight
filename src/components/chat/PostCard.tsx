import { Eye, MoreHorizontal, Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { CubeMessage } from "@/lib/chat/types";
import { POST_REACTIONS, pollTotal, splitLinks, summarizeReactions, type PostStats } from "@/lib/chat/community";
import { AttachmentView } from "./AttachmentView";
import { ListingCards } from "@/components/market/ChatCards";
import { ChatAvatar } from "./ChatAvatar";

interface Props {
  post: CubeMessage;
  stats?: PostStats;
  userId: string;
  communityTitle: string;
  communityAvatar: string | null;
  /** Subscribers may react and vote; visitors only read. */
  canInteract: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canPin: boolean;
  onReact: (post: CubeMessage, emoji: string) => void;
  onVote: (optionId: string) => void;
  onEdit: (post: CubeMessage) => void;
  onDelete: (post: CubeMessage) => void;
  onPin: (post: CubeMessage) => void;
}

export function PostText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-foreground [overflow-wrap:anywhere]">
      {splitLinks(text).map((part, index) => part.type === "link"
        ? <a key={index} href={part.value} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{part.value}</a>
        : <span key={index}>{part.value}</span>)}
    </p>
  );
}

export function PostCard({ post, stats, userId, communityTitle, communityAvatar, canInteract, canEdit, canDelete, canPin, onReact, onVote, onEdit, onDelete, onPin }: Props) {
  const reactions = summarizeReactions(post.message_reactions, userId);
  const attachments = post.message_attachments ?? [];
  const media = attachments.filter((item) => /^(image|video)\//.test(item.mime_type));
  const other = attachments.filter((item) => !/^(image|video)\//.test(item.mime_type));
  const poll = stats?.poll ?? null;
  const total = poll ? pollTotal(poll) : 0;
  const hasMenu = canEdit || canDelete || canPin;
  const date = new Date(post.created_at);

  return (
    <article id={`post-${post.id}`} data-testid="community-post" className="card-glass overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-300">
      <header className="flex items-center gap-3 px-4 pt-4">
        <ChatAvatar path={communityAvatar} name={communityTitle} className="h-9 w-9" fallbackClassName="bg-primary/10 text-primary text-sm font-semibold" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground" data-testid="post-author">{communityTitle}</p>
          <p className="text-[11px] text-muted-foreground">
            <time dateTime={post.created_at}>{date.toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</time>
            {post.edited_at && " · изменено"}
          </p>
        </div>
        {post.is_pinned && <Pin size={14} className="shrink-0 text-primary" aria-label="Закреплено" />}
        {hasMenu && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label="Действия с публикацией" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary"><MoreHorizontal size={17} /></button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canEdit && <DropdownMenuItem onClick={() => onEdit(post)}><Pencil size={15} className="mr-2" />Редактировать</DropdownMenuItem>}
              {canPin && <DropdownMenuItem onClick={() => onPin(post)}>{post.is_pinned ? <PinOff size={15} className="mr-2" /> : <Pin size={15} className="mr-2" />}{post.is_pinned ? "Открепить" : "Закрепить"}</DropdownMenuItem>}
              {canDelete && <DropdownMenuItem onClick={() => onDelete(post)} className="text-destructive focus:text-destructive"><Trash2 size={15} className="mr-2" />Удалить</DropdownMenuItem>}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </header>

      <div className="space-y-3 px-4 py-3">
        {post.content && <PostText text={post.content} />}
        {media.length > 0 && (
          <div className={media.length > 1 ? "grid grid-cols-2 gap-1.5" : ""}>
            {media.map((attachment) => <AttachmentView key={attachment.id} attachment={attachment} compact={media.length > 1} />)}
          </div>
        )}
        {other.length > 0 && <div className="space-y-2">{other.map((attachment) => <AttachmentView key={attachment.id} attachment={attachment} />)}</div>}
        <ListingCards items={post.message_listings} tone="post" />
        {poll && (
          <div className="rounded-2xl border border-border bg-secondary/40 p-3" data-testid="post-poll">
            <p className="text-sm font-semibold text-foreground">{poll.question}</p>
            <div className="mt-2 space-y-1.5">
              {poll.options.map((option) => {
                const percent = total ? Math.round((option.votes / total) * 100) : 0;
                const mine = poll.my_option === option.id;
                return (
                  <button
                    key={option.id} type="button" disabled={!canInteract} onClick={() => onVote(option.id)} aria-pressed={mine}
                    className={`relative block w-full overflow-hidden rounded-xl border px-3 py-2 text-left text-sm transition-colors ${mine ? "border-primary" : "border-border"} disabled:cursor-default`}
                  >
                    <span className="absolute inset-y-0 left-0 bg-primary/15 transition-[width] duration-500" style={{ width: `${percent}%` }} />
                    <span className="relative flex items-center justify-between gap-3">
                      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{option.label}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{percent}% · {option.votes}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">Голосов: {total}</p>
          </div>
        )}
      </div>

      <footer className="flex items-center gap-2 border-t border-border px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap gap-1" data-testid="post-reactions">
          {POST_REACTIONS.map((emoji) => {
            const count = reactions.counts[emoji] ?? 0;
            const mine = reactions.mine === emoji;
            if (!canInteract && count === 0) return null;
            return (
              <button
                key={emoji} type="button" disabled={!canInteract} onClick={() => onReact(post, emoji)} aria-pressed={mine}
                aria-label={`Реакция ${emoji}${count ? `, ${count}` : ""}`}
                className={`inline-flex h-8 items-center gap-1 rounded-full px-2 text-sm transition-all active:scale-90 disabled:cursor-default ${mine ? "bg-primary/15 ring-1 ring-primary" : count ? "bg-secondary" : "opacity-60 hover:bg-secondary hover:opacity-100"}`}
              >
                <span>{emoji}</span>
                {count > 0 && <span className="text-xs font-medium tabular-nums text-foreground">{count}</span>}
              </button>
            );
          })}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground" data-testid="post-views" aria-label="Просмотры">
          <Eye size={14} />{stats?.views ?? 0}
        </span>
      </footer>
    </article>
  );
}
