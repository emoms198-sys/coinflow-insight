// Bridge to navigate to the AI Chat screen with a prefilled message.
// Any screen can call openAiChat("...") to jump to AI Chat and auto-send.

const PREFILL_KEY = "cube_ai_prefill";
const EVENT_NAME = "cube-ai-navigate";

export const openAiChat = (prompt: string) => {
  try {
    sessionStorage.setItem(PREFILL_KEY, prompt);
  } catch {
    // ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
};

export const consumeAiChatPrefill = (): string | null => {
  try {
    const v = sessionStorage.getItem(PREFILL_KEY);
    if (v) sessionStorage.removeItem(PREFILL_KEY);
    return v;
  } catch {
    return null;
  }
};

export const AI_CHAT_NAVIGATE_EVENT = EVENT_NAME;
