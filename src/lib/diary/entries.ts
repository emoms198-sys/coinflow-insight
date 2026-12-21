// Pure rules of the diary list: what an entry is called, what a search finds and which days have writing.
export interface DiaryLike {
  id: string;
  text: string;
  date: string;
  entryType: "note" | "task";
  completed: boolean;
  title: string;
  mood: string;
  gratitude: string;
  summary: string;
  lessons: string;
  photos: string[];
}

export type DiaryKind = "all" | "journal" | "tasks" | "maps";

export const MOODS = [
  { id: "great", ru: "Отлично", en: "Great" },
  { id: "good", ru: "Хорошо", en: "Good" },
  { id: "calm", ru: "Спокойно", en: "Calm" },
  { id: "tired", ru: "Устал", en: "Tired" },
  { id: "hard", ru: "Тяжело", en: "Hard" },
] as const;

export const moodLabel = (id: string, language: "ru" | "en") => {
  const mood = MOODS.find((item) => item.id === id);
  return mood ? mood[language] : "";
};

/** Local calendar day of a timestamp as YYYY-MM-DD. */
export function dayKey(iso: string | Date) {
  const date = typeof iso === "string" ? new Date(iso) : iso;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** The title the writer gave, otherwise the first line of the text. */
export function entryTitle(entry: Pick<DiaryLike, "title" | "text">, fallback = "Без названия") {
  const title = entry.title.trim();
  if (title) return title;
  const first = entry.text.split("\n").find((line) => line.trim())?.trim() ?? "";
  return first ? (first.length > 70 ? `${first.slice(0, 70)}…` : first) : fallback;
}

/** Text shown under the title: the body without the line already used as the title. */
export function entryExcerpt(entry: Pick<DiaryLike, "title" | "text">, limit = 180) {
  let body = entry.text.trim();
  if (!entry.title.trim()) body = body.split("\n").slice(1).join("\n").trim();
  return body.length > limit ? `${body.slice(0, limit)}…` : body;
}

export function matchesSearch(entry: DiaryLike, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [entry.title, entry.text, entry.gratitude, entry.summary, entry.lessons].some((value) => value.toLowerCase().includes(q));
}

export function filterEntries(entries: DiaryLike[], options: { query?: string; day?: string | null; kind?: DiaryKind; mapIds?: Set<string> }) {
  const { query = "", day = null, kind = "all", mapIds = new Set<string>() } = options;
  return entries.filter((entry) => {
    if (kind === "tasks" && entry.entryType !== "task") return false;
    if (kind === "journal" && (entry.entryType !== "note" || mapIds.has(entry.id))) return false;
    if (kind === "maps" && !mapIds.has(entry.id)) return false;
    if (day && dayKey(entry.date) !== day) return false;
    return matchesSearch(entry, query);
  });
}

export function daysWithEntries(entries: Pick<DiaryLike, "date">[]) {
  return new Set(entries.map((entry) => dayKey(entry.date)));
}

/** Nothing worth saving: every field is blank and there are no photos. */
export function isDraftEmpty(draft: Pick<DiaryLike, "title" | "text" | "mood" | "gratitude" | "summary" | "lessons" | "photos">) {
  return !draft.title.trim() && !draft.text.trim() && !draft.mood && !draft.gratitude.trim() && !draft.summary.trim() && !draft.lessons.trim() && draft.photos.length === 0;
}
