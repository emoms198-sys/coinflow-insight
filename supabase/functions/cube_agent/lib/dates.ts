// Pure date helpers for Cube AI. No Deno or browser APIs beyond Intl.

export function isValidTz(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: tz }); return true; } catch { return false; }
}

export function tzOffsetMinutes(tz: string, at: Date): number {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(at).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - at.getTime()) / 60000);
}

/** Wall-clock date, time and weekday (0 = Sunday) of `at` in `tz`. */
export function localParts(at: Date, tz: string): { date: string; time: string; weekday: number } {
  const shifted = new Date(at.getTime() + tzOffsetMinutes(tz, at) * 60000);
  const iso = shifted.toISOString();
  return { date: iso.slice(0, 10), time: iso.slice(11, 16), weekday: shifted.getUTCDay() };
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function dayOfMonth(date: string): number {
  return Number(date.slice(8, 10));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}

export function endOfMonth(date: string): string {
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

const WEEKDAYS_RU = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

/** Calendar lines the model reads instead of doing date arithmetic itself. */
export function calendar(today: string, days = 21): string[] {
  const lines: string[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, i);
    const label = i === 0 ? " — сегодня" : i === 1 ? " — завтра" : i === 2 ? " — послезавтра" : "";
    lines.push(`${date} ${WEEKDAYS_RU[weekdayOf(date)]}${label}`);
  }
  return lines;
}

/** "HH:MM" local wall-clock time in `tz` to a UTC "HH:MM:00" string. */
export function localTimeToUtc(hhmm: string, tz: string, at: Date): string {
  const [h, m] = hhmm.split(":").map(Number);
  let minutes = h * 60 + m - tzOffsetMinutes(tz, at);
  minutes = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;
}

export interface HabitSchedule {
  schedule_type: string;
  weekdays?: unknown;
  month_days?: unknown;
  show_date?: string | null;
  created_at?: string | null;
}

/** Mirrors the habit screen's schedule rule: is the habit planned for this date. */
export function isHabitScheduledOn(habit: HabitSchedule, date: string): boolean {
  switch (habit.schedule_type) {
    case "once": {
      const showDate = habit.show_date || (habit.created_at ? String(habit.created_at).slice(0, 10) : null);
      return showDate === date;
    }
    case "weekly":
      return Array.isArray(habit.weekdays) && habit.weekdays.includes(weekdayOf(date));
    case "monthly":
      return Array.isArray(habit.month_days) && habit.month_days.includes(dayOfMonth(date));
    default:
      return true;
  }
}
