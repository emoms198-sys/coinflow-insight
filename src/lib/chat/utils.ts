export const MAX_CHAT_FILE_SIZE = 25 * 1024 * 1024;

export function isChatNearBottom(scrollHeight: number, scrollTop: number, clientHeight: number) {
  return scrollHeight - scrollTop - clientHeight <= 48;
}

export function canManageChat(role: string) {
  return role === "owner" || role === "admin";
}

export function canUseChatPermission(role: string, permission: string) {
  return canManageChat(role) || (permission === "members" && ["member", "moderator"].includes(role));
}

const DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/zip",
  "application/x-zip-compressed",
  "application/x-rar-compressed",
  "application/vnd.rar",
  "application/x-7z-compressed",
  "text/plain",
]);

export function normalizeUsername(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function isValidUsername(value: string) {
  return /^[a-z0-9_]{3,20}$/.test(normalizeUsername(value));
}

export function validateChatFile(file: Pick<File, "size" | "type">) {
  if (file.size <= 0) return "Файл пуст";
  if (file.size > MAX_CHAT_FILE_SIZE) return "Размер файла превышает 25 МБ";
  const allowed = /^(image|video|audio)\//.test(file.type) || DOCUMENT_MIME_TYPES.has(file.type);
  return allowed ? null : "Этот формат файла не поддерживается";
}

export function safeChatFileName(value: string) {
  const cleaned = value.normalize("NFKD").replace(/[^a-zA-Z0-9а-яА-ЯёЁ._-]/g, "_");
  return cleaned.slice(-120) || "file";
}

export function messageTypeForFile(mimeType: string): "image" | "video" | "audio" | "file" {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return "file";
}

export function buildAttachmentPath(conversationId: string, messageId: string, fileName: string) {
  return `${conversationId}/${messageId}/${crypto.randomUUID()}-${safeChatFileName(fileName)}`;
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function displayName(username?: string | null, fullName?: string | null, fallback = "Пользователь Cube") {
  return fullName?.trim() || (username ? `@${username}` : fallback);
}
