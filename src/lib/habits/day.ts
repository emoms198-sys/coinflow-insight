// Numbers shown on the habit dashboard. Everything is derived from the habits'
// own schedules and completion marks; nothing is estimated.
import { addDays, dayOfWeek, parseKey } from "@/lib/progress/period";
import { dayStreaks } from "@/lib/progress/stats";

export interface DayHabit {
  completedDates: string[];
  scheduleType: "once" | "daily" | "weekly" | "monthly";
  weekdays: number[];
  monthDays: number[];
  showDate?: string;
}

/** Whether the habit is planned for the given day (YYYY-MM-DD) by its schedule. */
export function isHabitScheduledOn(h: DayHabit, iso: string): boolean {
  switch (h.scheduleType) {
    case "once":
      return !!h.showDate && h.showDate === iso;
    case "weekly":
      return Array.isArray(h.weekdays) && h.weekdays.includes(dayOfWeek(iso));
    case "monthly":
      return Array.isArray(h.monthDays) && h.monthDays.includes(parseKey(iso).d);
    default:
      return true;
  }
}

export interface DayProgress { date: string; total: number; done: number; remaining: number; percent: number | null }

/** Planned and completed habits of one day; percent is null when nothing was planned. */
export function dayProgress(habits: DayHabit[], iso: string): DayProgress {
  const planned = habits.filter((h) => isHabitScheduledOn(h, iso));
  const done = planned.filter((h) => h.completedDates.includes(iso)).length;
  return {
    date: iso,
    total: planned.length,
    done,
    remaining: planned.length - done,
    percent: planned.length ? Math.round((done / planned.length) * 100) : null,
  };
}

/** The last `count` days ending today, oldest first. */
export function recentDays(habits: DayHabit[], today: string, count = 7): DayProgress[] {
  return Array.from({ length: count }, (_, i) => dayProgress(habits, addDays(today, i - (count - 1))));
}

/** Current and best run of consecutive days with at least one completed habit; the same rule as the profile. */
export function markStreaks(habits: DayHabit[], today: string): { current: number; best: number } {
  const days = new Set<string>();
  for (const h of habits) for (const d of h.completedDates) if (d <= today) days.add(d);
  const { current, max } = dayStreaks(days, today);
  return { current, best: max };
}
