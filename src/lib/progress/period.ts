// Date helpers for the "My progress" screen.
// All ranges are expressed as inclusive calendar-day keys ("YYYY-MM-DD") in the
// user's timezone, so every record is counted on exactly one day.

export type PeriodKind = "week" | "month" | "year" | "custom";

export interface DateRange {
  start: string; // inclusive
  end: string; // inclusive
}

export interface PeriodRanges {
  current: DateRange;
  previous: DateRange;
}

const pad = (n: number) => String(n).padStart(2, "0");

export const keyFromParts = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

export function parseKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return { y, m, d };
}

function keyToUTCDate(key: string): Date {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d));
}

const utcDateToKey = (dt: Date) => dt.toISOString().slice(0, 10);

export function addDays(key: string, n: number): string {
  const d = keyToUTCDate(key);
  d.setUTCDate(d.getUTCDate() + n);
  return utcDateToKey(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((keyToUTCDate(b).getTime() - keyToUTCDate(a).getTime()) / 86_400_000);
}

export const lengthDays = (r: DateRange) => diffDays(r.start, r.end) + 1;

/** 0 = Sunday … 6 = Saturday (same convention as Date#getDay). */
export const dayOfWeek = (key: string) => keyToUTCDate(key).getUTCDay();

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export const minKey = (a: string, b: string) => (a < b ? a : b);
export const maxKey = (a: string, b: string) => (a > b ? a : b);

export const inRange = (key: string | null | undefined, r: DateRange) =>
  !!key && key >= r.start && key <= r.end;

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(tz: string): Intl.DateTimeFormat | null {
  if (formatterCache.has(tz)) return formatterCache.get(tz)!;
  try {
    const f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    formatterCache.set(tz, f);
    return f;
  } catch {
    return null;
  }
}

/** Calendar day of an instant (timestamp) in the given IANA timezone. */
export function tsToKey(ts: string | Date | null | undefined, tz: string): string | null {
  if (!ts) return null;
  const date = typeof ts === "string" ? new Date(ts) : ts;
  if (Number.isNaN(date.getTime())) return null;
  const f = getFormatter(tz);
  if (!f) return utcDateToKey(date);
  const parts = Object.fromEntries(f.formatToParts(date).map((p) => [p.type, p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** Local calendar day of a JS Date (as picked in a calendar widget). */
export const localDateToKey = (d: Date) => keyFromParts(d.getFullYear(), d.getMonth() + 1, d.getDate());
export const keyToLocalDate = (key: string) => {
  const { y, m, d } = parseKey(key);
  return new Date(y, m - 1, d);
};

function shiftMonth(y: number, m: number, offset: number) {
  const idx = y * 12 + (m - 1) + offset;
  return { y: Math.floor(idx / 12), m: (idx % 12) + 1 };
}

/**
 * Current and comparison ranges.
 * - week / month / year: calendar period containing `today` shifted by `offset`
 *   (0 = current, -1 = previous …). The current period never extends past today.
 *   The comparison period starts at the beginning of the previous calendar period
 *   and has the same number of days (capped at that period's end).
 * - custom: the given range; comparison is the same number of days right before it.
 */
export function getPeriodRanges(
  kind: PeriodKind,
  today: string,
  offset = 0,
  custom?: DateRange,
): PeriodRanges {
  const off = Math.min(0, offset);

  if (kind === "custom" && custom) {
    let { start, end } = custom;
    if (start > end) [start, end] = [end, start];
    end = minKey(end, today);
    start = minKey(start, end);
    const len = diffDays(start, end) + 1;
    return {
      current: { start, end },
      previous: { start: addDays(start, -len), end: addDays(start, -1) },
    };
  }

  if (kind === "week") {
    const monday = addDays(today, -((dayOfWeek(today) + 6) % 7));
    const start = addDays(monday, 7 * off);
    const end = minKey(addDays(start, 6), today);
    const len = diffDays(start, end) + 1;
    const pStart = addDays(start, -7);
    return { current: { start, end }, previous: { start: pStart, end: addDays(pStart, len - 1) } };
  }

  if (kind === "year") {
    const y = parseKey(today).y + off;
    const start = keyFromParts(y, 1, 1);
    const end = minKey(keyFromParts(y, 12, 31), today);
    const len = diffDays(start, end) + 1;
    const pStart = keyFromParts(y - 1, 1, 1);
    return {
      current: { start, end },
      previous: { start: pStart, end: minKey(addDays(pStart, len - 1), keyFromParts(y - 1, 12, 31)) },
    };
  }

  // month (default)
  const t = parseKey(today);
  const { y, m } = shiftMonth(t.y, t.m, off);
  const start = keyFromParts(y, m, 1);
  const end = minKey(keyFromParts(y, m, daysInMonth(y, m)), today);
  const len = diffDays(start, end) + 1;
  const p = shiftMonth(y, m, -1);
  const pStart = keyFromParts(p.y, p.m, 1);
  const pLast = keyFromParts(p.y, p.m, daysInMonth(p.y, p.m));
  return {
    current: { start, end },
    previous: { start: pStart, end: minKey(addDays(pStart, len - 1), pLast) },
  };
}

export type BucketGranularity = "day" | "week" | "month";

export interface Bucket {
  start: string;
  end: string;
  granularity: BucketGranularity;
}

/** Split a range into chart buckets: days (≤31 days), weeks (≤180), otherwise months. */
export function getBuckets(r: DateRange): Bucket[] {
  const len = lengthDays(r);
  const out: Bucket[] = [];
  if (len <= 31) {
    for (let k = r.start; k <= r.end; k = addDays(k, 1)) out.push({ start: k, end: k, granularity: "day" });
    return out;
  }
  if (len <= 180) {
    for (let k = r.start; k <= r.end; k = addDays(k, 7)) {
      out.push({ start: k, end: minKey(addDays(k, 6), r.end), granularity: "week" });
    }
    return out;
  }
  let { y, m } = parseKey(r.start);
  for (;;) {
    const s = maxKey(keyFromParts(y, m, 1), r.start);
    if (s > r.end) break;
    const e = minKey(keyFromParts(y, m, daysInMonth(y, m)), r.end);
    out.push({ start: s, end: e, granularity: "month" });
    ({ y, m } = shiftMonth(y, m, 1));
  }
  return out;
}

export function bucketLabel(b: Bucket, locale: string): string {
  const d = keyToLocalDate(b.start);
  if (b.granularity === "month") return d.toLocaleDateString(locale, { month: "short" });
  if (b.granularity === "week") return d.toLocaleDateString(locale, { day: "numeric", month: "numeric" });
  return String(d.getDate());
}

export function formatRange(r: DateRange, locale: string): string {
  const s = keyToLocalDate(r.start);
  const e = keyToLocalDate(r.end);
  if (r.start === r.end) return s.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" });
  const sameYear = s.getFullYear() === e.getFullYear();
  const left = s.toLocaleDateString(locale, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  const right = e.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
  return `${left} – ${right}`;
}
