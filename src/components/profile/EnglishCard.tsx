import { motion } from "framer-motion";
import { ArrowRight, BookOpenCheck, GraduationCap, Languages, type LucideIcon } from "lucide-react";
import london from "@/assets/profile/english-london.jpg.asset.json";
import { useFinance } from "@/contexts/FinanceContext";
import type { ProfileStats } from "@/lib/profile/stats";

const LEVEL_NAMES: { ru: string; en: string }[] = [
  { ru: "Базовый", en: "Basic" },
  { ru: "Элементарный", en: "Elementary" },
  { ru: "Средний", en: "Intermediate" },
  { ru: "Выше среднего", en: "Upper Intermediate" },
  { ru: "Продвинутый", en: "Advanced" },
  { ru: "Мастерство", en: "Mastery" },
];

const RING = 68;
const STROKE = 6;
const RADIUS = (RING - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

const Metric = ({ icon: Icon, value, label }: { icon: LucideIcon; value: string | number; label: string }) => (
  <span className="block min-w-0 px-2 text-center">
    <Icon size={14} className="mx-auto text-gold" />
    <span className="mt-1 block truncate text-base font-bold leading-none tabular-nums">{value}</span>
    <span className="mt-1 block text-[10px] leading-tight text-photo-foreground/70">{label}</span>
  </span>
);

/** The one entry to the English section: the learner's real progress over a London evening. */
export function EnglishCard({ english, onOpen }: { english: ProfileStats["english"]; onOpen: () => void }) {
  const { t } = useFinance();
  const percent = english.wordsPercent ?? 0;
  const levelName = LEVEL_NAMES[english.wordLevel - 1] ?? LEVEL_NAMES[0];

  return (
    <motion.button
      type="button" onClick={onOpen} data-testid="stat-english" whileTap={{ scale: 0.985 }}
      className="group relative block w-full overflow-hidden rounded-3xl border border-border text-left text-photo-foreground shadow-xl"
    >
      <span className="absolute inset-0 bg-photo" />
      <img src={london.url} alt="" loading="lazy" className="absolute inset-0 h-full w-full scale-105 object-cover object-[78%_50%] blur-[2px]" />
      <span className="absolute inset-0 bg-gradient-to-b from-photo/30 via-photo/45 to-photo/85" />

      <span className="relative block p-5">
        <span className="flex items-start justify-between gap-3">
          <span className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">{t("Обучение", "Learning")}</span>
            <span className="mt-1 block text-2xl font-bold leading-tight">{t("Английский язык", "English")}</span>
            <span className="mt-1.5 block text-sm text-photo-foreground/85" data-testid="english-level">
              {t(`Уровень ${english.wordLevel} · ${levelName.ru}`, `Level ${english.wordLevel} · ${levelName.en}`)}
            </span>
            {english.level && <span className="mt-0.5 block text-xs text-photo-foreground/65">{t(`Личный план: ${english.level}`, `Personal plan: ${english.level}`)}</span>}
          </span>
          <span className="relative shrink-0" style={{ width: RING, height: RING }}>
            <svg width={RING} height={RING} className="-rotate-90" aria-hidden="true">
              <circle cx={RING / 2} cy={RING / 2} r={RADIUS} fill="none" stroke="hsl(var(--photo-foreground) / 0.18)" strokeWidth={STROKE} />
              <motion.circle
                cx={RING / 2} cy={RING / 2} r={RADIUS} fill="none" stroke="hsl(var(--gold))" strokeWidth={STROKE} strokeLinecap="round"
                strokeDasharray={LENGTH} initial={{ strokeDashoffset: LENGTH }} animate={{ strokeDashoffset: LENGTH * (1 - percent / 100) }}
                transition={{ duration: 1, ease: "easeOut" }}
              />
            </svg>
            <span className="absolute inset-0 grid place-items-center">
              <span className="text-center">
                <span className="block text-base font-bold leading-none tabular-nums" data-testid="english-percent">{percent}%</span>
                <span className="mt-0.5 block text-[8px] uppercase tracking-wide text-photo-foreground/65">{t("прогресс", "progress")}</span>
              </span>
            </span>
          </span>
        </span>

        <span className="mt-4 grid grid-cols-3 divide-x divide-photo-foreground/15 rounded-2xl photo-glass py-3">
          <Metric icon={Languages} value={english.words} label={t("слов изучено", "words learned")} />
          <Metric icon={BookOpenCheck} value={english.lessonsTotal ? `${english.lessonsDone}/${english.lessonsTotal}` : english.lessonsDone} label={t("уроков пройдено", "lessons done")} />
          <Metric icon={GraduationCap} value={`${english.wordLevelLearned}/${english.wordLevelTotal}`} label={t("слов уровня", "level words")} />
        </span>

        <span className="mt-3 block" data-testid="english-current">
          <span className="block text-[10px] uppercase tracking-wide text-photo-foreground/60">{t("Текущий урок", "Current lesson")}</span>
          <span className="mt-0.5 block truncate text-sm font-medium">
            {english.currentLesson
              ? t(`День ${english.currentLesson.day} · ${english.currentLesson.title}`, `Day ${english.currentLesson.day} · ${english.currentLesson.title}`)
              : english.lessonsTotal
                ? t("Все уроки личного плана пройдены", "Every lesson of the personal plan is done")
                : t(`Слова уровня ${english.wordLevel} — личный план ещё не создан`, `Level ${english.wordLevel} words — no personal plan yet`)}
          </span>
        </span>

        <span className="mt-4 flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground shadow-lg">
          {english.hasData ? t("Продолжить обучение", "Continue learning") : t("Начать обучение", "Start learning")}
          <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
        </span>
      </span>
    </motion.button>
  );
}
