export type ConversationType = "direct" | "group" | "community" | "workgroup";

export interface ChatProfile {
  id: string;
  username: string | null;
  full_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  last_seen_at: string | null;
}

export interface ConversationSummary {
  conversation_id: string;
  type: ConversationType;
  title: string | null;
  description: string | null;
  avatar_url: string | null;
  is_public: boolean;
  role: "owner" | "admin" | "moderator" | "editor" | "member";
  last_read_at: string | null;
  other_user_id: string | null;
  other_username: string | null;
  other_full_name: string | null;
  other_avatar_url: string | null;
  last_message_id: string | null;
  last_message_content: string | null;
  last_message_type: string | null;
  last_message_created_at: string | null;
  last_message_sender_id: string | null;
  unread_count: number;
}

export interface MessageAttachment {
  id: string;
  message_id: string;
  bucket_id: string;
  storage_path: string;
  file_name: string;
  file_size: number;
  mime_type: string;
  created_at: string;
}

export interface MessageReaction {
  message_id: string;
  user_id: string;
  emoji: string;
}

export interface MessageRead {
  message_id: string;
  user_id: string;
  delivered_at: string;
  read_at: string | null;
}

export interface SharedResult {
  id: string;
  owner_id: string;
  result_type: "habit" | "discipline" | "finance" | "goal" | "english" | "task" | "achievement";
  title: string;
  result_date: string;
  data: Record<string, string | number | boolean>;
  source_path: string;
}

export interface CubeMessage {
  id: string;
  client_id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: "text" | "image" | "video" | "audio" | "voice" | "file" | "result" | "post" | "listing" | "order";
  reply_to_message_id: string | null;
  forwarded_from_message_id: string | null;
  shared_result_id: string | null;
  is_pinned: boolean;
  deleted_at: string | null;
  edited_at?: string | null;
  created_at: string;
  message_attachments?: MessageAttachment[];
  message_reactions?: MessageReaction[];
  message_reads?: MessageRead[];
  shared_results?: SharedResult | null;
  /** CUBE Market cards: products attached to the message and the order it carries. */
  message_listings?: { position: number; listings: { id: string; title: string; price: number; discount_price: number | null; photos: string[]; status: "active" | "hidden" | "archived" | "blocked" } | null }[];
  order_id?: string | null;
  orders?: { id: string; number: number; status: "new" | "confirmed" | "assembling" | "ready" | "shipped" | "completed" | "cancelled"; total: number; shop_id: string; buyer_id: string } | null;
  pending?: boolean;
  failed?: boolean;
}

export interface ChatResultDraft {
  resultType: SharedResult["result_type"];
  title: string;
  data: Record<string, string | number | boolean>;
  sourcePath: string;
  resultDate?: string;
}
