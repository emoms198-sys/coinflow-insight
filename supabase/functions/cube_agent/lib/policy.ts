// Rules deciding when Cube AI may act on its own and what it may remember.

export type Risk = "read" | "write" | "confirm";

/** A single request touching more records than this needs the user's confirmation. */
export const BULK_LIMIT = 5;

export function needsConfirmation(risk: Risk, autoExecute: boolean, affected: number): boolean {
  if (risk === "read") return false;
  if (risk === "confirm") return true;
  if (!autoExecute) return true;
  return affected > BULK_LIMIT;
}

const SENSITIVE = [
  /парол/i, /password/i, /passwd/i, /api[\s_-]?key/i, /секретн\S* ключ/i, /secret/i, /token/i, /токен/i,
  /\bcvv\b/i, /\bcvc\b/i, /пин[\s-]?код/i, /\bpin\b/i, /(?:\d[ -]?){13,19}/, /sk-[a-z0-9]{8,}/i,
];

/** Passwords, keys and card numbers never go into the assistant's memory. */
export function isSensitiveMemory(text: string): boolean {
  return SENSITIVE.some((pattern) => pattern.test(text));
}
