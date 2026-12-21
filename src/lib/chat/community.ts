// Rules of a community that works as a channel. They mirror what the database enforces,
// so the interface never offers an action the server would refuse.
import type { MessageReaction } from "./types";

export const POST_REACTIONS = ["❤️", "🔥", "👍", "👏", "💯", "😍"] as const;

export type CommunityPermissionKey = "post" | "edit_own" | "edit_others" | "delete" | "pin" | "subscribers" | "appearance";

export interface CommunityPermissions {
  can_post: boolean;
  can_edit_own: boolean;
  can_edit_others: boolean;
  can_delete: boolean;
  can_pin: boolean;
  can_manage_subscribers: boolean;
  can_manage_appearance: boolean;
}

export const NO_PERMISSIONS: CommunityPermissions = {
  can_post: false, can_edit_own: false, can_edit_others: false, can_delete: false,
  can_pin: false, can_manage_subscribers: false, can_manage_appearance: false,
};

export const PERMISSION_FIELDS: { key: CommunityPermissionKey; field: keyof CommunityPermissions; label: string }[] = [
  { key: "post", field: "can_post", label: "Создание публикаций" },
  { key: "edit_own", field: "can_edit_own", label: "Редактирование своих публикаций" },
  { key: "edit_others", field: "can_edit_others", label: "Редактирование чужих публикаций" },
  { key: "delete", field: "can_delete", label: "Удаление публикаций" },
  { key: "pin", field: "can_pin", label: "Закрепление публикаций" },
  { key: "subscribers", field: "can_manage_subscribers", label: "Управление подписчиками" },
  { key: "appearance", field: "can_manage_appearance", label: "Оформление сообщества" },
];

export interface CommunityInfo {
  conversation_id: string;
  title: string;
  description: string;
  avatar_url: string | null;
  cover_url: string | null;
  username: string | null;
  is_public: boolean;
  created_at: string;
  subscribers: number;
  role: string | null;
  muted: boolean;
  permissions: CommunityPermissions | null;
  request_status: string | null;
}

export interface PollData {
  question: string;
  my_option: string | null;
  options: { id: string; label: string; votes: number }[];
}

export interface PostStats { views: number; poll: PollData | null }

/** The creator may do everything; an administrator or editor only what the creator switched on; a subscriber nothing. */
export function communityCan(role: string | null | undefined, permissions: CommunityPermissions | null | undefined, key: CommunityPermissionKey) {
  if (role === "owner") return true;
  if (role !== "admin" && role !== "editor") return false;
  const field = PERMISSION_FIELDS.find((item) => item.key === key)?.field;
  return !!(field && permissions?.[field]);
}

/** Who sees the management panel: the creator and staff holding at least one permission. */
export function hasCommunityPanel(role: string | null | undefined, permissions: CommunityPermissions | null | undefined) {
  return PERMISSION_FIELDS.some((item) => communityCan(role, permissions, item.key));
}

export function canEditPost(role: string | null | undefined, permissions: CommunityPermissions | null | undefined, own: boolean) {
  return communityCan(role, permissions, own ? "edit_own" : "edit_others");
}

/** Real reaction totals of one post and the single reaction the reader chose. */
export function summarizeReactions(reactions: MessageReaction[] | undefined, userId: string) {
  const counts: Record<string, number> = {};
  let mine: string | null = null;
  for (const reaction of reactions ?? []) {
    counts[reaction.emoji] = (counts[reaction.emoji] ?? 0) + 1;
    if (reaction.user_id === userId) mine = reaction.emoji;
  }
  return { counts, mine, total: (reactions ?? []).length };
}

const URL_PATTERN = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/g;

export function extractLinks(text: string): string[] {
  return [...new Set(text.match(URL_PATTERN) ?? [])];
}

/** Splits post text into plain parts and links so links can be rendered as anchors. */
export function splitLinks(text: string): { type: "text" | "link"; value: string }[] {
  const parts: { type: "text" | "link"; value: string }[] = [];
  let last = 0;
  for (const match of text.matchAll(URL_PATTERN)) {
    const start = match.index ?? 0;
    if (start > last) parts.push({ type: "text", value: text.slice(last, start) });
    parts.push({ type: "link", value: match[0] });
    last = start + match[0].length;
  }
  if (last < text.length) parts.push({ type: "text", value: text.slice(last) });
  return parts;
}

export function pollTotal(poll: PollData) {
  return poll.options.reduce((sum, option) => sum + option.votes, 0);
}

export function cleanPollOptions(options: string[]) {
  return options.map((option) => option.trim()).filter(Boolean);
}

/** A poll needs a question and two to eight answers. */
export function isValidPoll(question: string, options: string[]) {
  const cleaned = cleanPollOptions(options);
  return question.trim().length > 0 && question.trim().length <= 300 && cleaned.length >= 2 && cleaned.length <= 8;
}

export const ROLE_LABELS: Record<string, string> = {
  owner: "Создатель", admin: "Администратор", editor: "Редактор", moderator: "Подписчик", member: "Подписчик",
};

export const ACTION_LABELS: Record<string, string> = {
  post_published: "Публикация создана", post_edited: "Публикация изменена", post_deleted: "Публикация удалена",
  post_pinned: "Публикация закреплена", post_unpinned: "Публикация откреплена", staff_updated: "Изменены полномочия",
  subscriber_removed: "Подписчик удалён", request_accepted: "Заявка принята", request_declined: "Заявка отклонена",
  appearance_updated: "Изменено оформление", ownership_transferred: "Переданы права создателя",
};
