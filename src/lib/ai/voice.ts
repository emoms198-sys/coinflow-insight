// Voice helpers for the AI chat: recording format, speech recognition availability and the choice between methods.

export type TranscriptionMethod = "browser" | "server" | "manual";

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export function pickRecordingMime(isSupported: (mime: string) => boolean): string | undefined {
  return MIME_CANDIDATES.find((mime) => { try { return isSupported(mime); } catch { return false; } });
}

export function extensionForMime(mime: string): string {
  if (mime.includes("mp4") || mime.includes("m4a") || mime.includes("aac")) return "m4a";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("wav")) return "wav";
  return "webm";
}

/** True inside the Cube mobile app built with Median.co (it marks its WebView user agent). */
export function isMedianApp(userAgent: string): boolean {
  return /median|gonative/i.test(userAgent);
}

export function getSpeechRecognition(): (new () => any) | null {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Which way a recording becomes text. Free in-browser recognition wins when it produced text;
 * the paid server fallback is used only when it is allowed and the device is online; otherwise the user types.
 */
export function chooseTranscription(input: { browserText: string; serverAllowed: boolean; online: boolean }): TranscriptionMethod {
  if (input.browserText.trim().length > 0) return "browser";
  if (input.serverAllowed && input.online) return "server";
  return "manual";
}

export function microphoneErrorMessage(error: unknown): string {
  const name = (error as { name?: string })?.name ?? "";
  if (name === "NotAllowedError" || name === "SecurityError") return "Нет доступа к микрофону. Разреши его в настройках браузера или приложения и попробуй снова.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Микрофон не найден на этом устройстве.";
  if (name === "NotReadableError" || name === "AbortError") return "Микрофон занят другим приложением. Закрой его и попробуй снова.";
  return "Не удалось начать запись. Попробуй ещё раз.";
}
