import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Flame, Quote, Target, Trophy, type LucideIcon } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { useDailyQuote } from "@/hooks/useDailyQuote";
import { useMyProfile } from "@/hooks/useProfile";
import { getCover } from "@/lib/profile/covers";
import type { DayProgress } from "@/lib/habits/day";

interface Props {
  day: DayProgress;
  week: DayProgress[];
  streak: { current: number; best: number };
  dateLabel: string;
  onShiftDate: (delta: number) => void;
  onSelectDate: (iso: string) => void;
}

const RING = 88;
const STROKE = 7;
const RADIUS = (RING - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

const Metric = ({ icon: Icon, value, label, testId }: { icon: LucideIcon; value: number; label: string; testId: string }) => (
  <div className="min-w-0 px-2.5 py-1.5">
    <p className="flex items-center gap-1.5 text-lg font-bold leading-none tabular-nums" data-testid={testId}>
      <Icon size={13} className="shrink-0 text-primary" />{value}
    </p>
    <p className="mt-1 truncate text-[10px] uppercase tracking-wide text-photo-foreground/65">{label}</p>
  </div>
);

/** Progress of the selected day, streaks, the last seven days and the quote of the day over one landscape. */
export function HabitDashboard({ day, week, streak, dateLabel, onShiftDate, onSelectDate }: Props) {
  const { t, language } = useFinance();
  const { quote } = useDailyQuote();
  const { data: profile } = useMyProfile();
  const cover = getCover(profile?.coverId);
  const locale = language === "ru" ? "ru-RU" : "en-US";
  const percent = day.percent ?? 0;

  return (
    <section data-testid="habit-dashboard" className="relative overflow-hidden rounded-3xl border border-photo-foreground/10 text-photo-foreground shadow-xl">
      <div className="absolute inset-0 bg-photo" />
      <img src={cover.src} alt="" data-testid="habit-dashboard-photo" className="absolute inset-0 h-full w-full scale-110 object-cover blur-[3px]" />
      <div className="absolute inset-0 bg-gradient-to-br from-photo/75 via-photo/50 to-primary/25" />

      <div className="relative p-3.5">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-photo-foreground/65">{t("Прогресс дня", "Daily progress")}</p>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => onShiftDate(-1)} aria-label={t("Предыдущий день", "Previous day")} className="grid h-6 w-6 place-items-center rounded-full photo-glass"><ChevronLeft size={14} /></button>
            <span className="min-w-[4.5rem] text-center text-xs font-semibold" data-testid="habit-date">{dateLabel}</span>
            <button type="button" onClick={() => onShiftDate(1)} aria-label={t("Следующий день", "Next day")} className="grid h-6 w-6 place-items-center rounded-full photo-glass"><ChevronRight size={14} /></button>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-3">
          <div className="relative shrink-0" style={{ width: RING, height: RING }}>
            <svg width={RING} height={RING} className="-rotate-90" aria-hidden="true">
              <circle cx={RING / 2} cy={RING / 2} r={RADIUS} fill="none" stroke="hsl(var(--photo-foreground) / 0.16)" strokeWidth={STROKE} />
              <motion.circle
                cx={RING / 2} cy={RING / 2} r={RADIUS} fill="none"
                stroke="hsl(var(--primary))" strokeWidth={STROKE} strokeLinecap="round"
                strokeDasharray={LENGTH}
                style={{ filter: "drop-shadow(0 0 5px hsl(var(--primary) / 0.7))" }}
                initial={{ strokeDashoffset: LENGTH }}
                animate={{ strokeDashoffset: LENGTH * (1 - percent / 100) }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </svg>
            <div className="absolute inset-0 grid place-items-center text-center">
              <div>
                <p className="text-xl font-bold leading-none tabular-nums" data-testid="habit-percent">{day.percent === null ? "—" : `${day.percent}%`}</p>
                <p className="mt-1 text-[9px] uppercase tracking-wide text-photo-foreground/65">{day.total ? `${day.done}/${day.total}` : t("нет плана", "no plan")}</p>
              </div>
            </div>
          </div>

          <div className="grid min-w-0 flex-1 grid-cols-2 divide-x divide-photo-foreground/15">
            <div className="divide-y divide-photo-foreground/15">
              <Metric icon={Check} value={day.done} label={t("выполнено", "done")} testId="habit-done" />
              <Metric icon={Flame} value={streak.current} label={t("серия, дней", "streak, days")} testId="habit-streak" />
            </div>
            <div className="divide-y divide-photo-foreground/15">
              <Metric icon={Target} value={day.remaining} label={t("осталось", "left")} testId="habit-remaining" />
              <Metric icon={Trophy} value={streak.best} label={t("лучшая серия", "best streak")} testId="habit-best" />
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex items-end gap-1.5" data-testid="habit-week" aria-label={t("Активность за 7 дней", "Last 7 days")}>
          {week.map((d) => {
            const selected = d.date === day.date;
            const weekday = new Date(`${d.date}T00:00:00Z`).toLocaleDateString(locale, { weekday: "short", timeZone: "UTC" }).slice(0, 2);
            return (
              <button
                key={d.date} type="button" onClick={() => onSelectDate(d.date)}
                aria-label={`${d.date}: ${d.done}/${d.total}`} aria-pressed={selected}
                className="flex min-w-0 flex-1 flex-col items-center gap-1"
              >
                <span className={`relative block h-6 w-full overflow-hidden rounded-md bg-photo-foreground/15 ${selected ? "ring-1 ring-photo-foreground/60" : ""}`}>
                  <motion.span
                    className="absolute inset-x-0 bottom-0 rounded-md bg-primary"
                    initial={{ height: 0 }} animate={{ height: `${d.done > 0 ? Math.max(d.percent ?? 0, 14) : 0}%` }} transition={{ duration: 0.6, ease: "easeOut" }}
                  />
                </span>
                <span className={`text-[9px] uppercase leading-none ${selected ? "font-bold text-photo-foreground" : "text-photo-foreground/60"}`}>{weekday}</span>
              </button>
            );
          })}
        </div>

        {quote && (
          <div className="mt-2.5 flex gap-2 border-t border-photo-foreground/15 pt-2.5" data-testid="habit-quote">
            <Quote size={13} className="mt-0.5 shrink-0 text-gold" />
            <p className="line-clamp-2 text-xs italic leading-snug text-photo-foreground/90">
              «{quote.quote}»{quote.author && <span className="not-italic text-photo-foreground/60"> — {quote.author}</span>}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
