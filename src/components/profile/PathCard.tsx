import { useLayoutEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Flag } from "lucide-react";
import { PATH_IMAGE } from "@/lib/profile/covers";
import type { AchievementProgress } from "@/lib/profile/achievements";
import type { StoredAchievement } from "@/hooks/useProfile";
import { useFinance } from "@/contexts/FinanceContext";
import { Medal } from "./Medal";

// Follows the footpath in the photograph, then continues up to the summit.
const TRAIL = "M174,198 C166,172 152,150 141,124 C131,113 113,110 113,106 C117,99 125,97 123,92 C133,70 158,42 171,17";

interface Props {
  progress: AchievementProgress[];
  stored: StoredAchievement[];
  onOpen: () => void;
}

/** The user's awards drawn as distance covered on a trail to a summit. */
export function PathCard({ progress, stored, onOpen }: Props) {
  const { t, language } = useFinance();
  const pathRef = useRef<SVGPathElement>(null);
  const [marker, setMarker] = useState<{ x: number; y: number } | null>(null);

  const storedIds = new Set(stored.map((row) => row.achievement_id));
  const total = progress.length;
  const done = progress.filter((p) => storedIds.has(p.def.id)).length;
  const ratio = total ? done / total : 0;

  const next = progress
    .filter((p) => !storedIds.has(p.def.id) && p.target > 0)
    .sort((a, b) => b.ratio - a.ratio)[0];
  const recent = [...stored]
    .sort((a, b) => (a.unlocked_at < b.unlocked_at ? 1 : -1))
    .map((row) => progress.find((p) => p.def.id === row.achievement_id))
    .filter(Boolean)
    .slice(0, 4) as AchievementProgress[];

  useLayoutEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const point = path.getPointAtLength(path.getTotalLength() * ratio);
    setMarker({ x: point.x, y: point.y });
  }, [ratio]);

  const stagesWord = (n: number) => {
    if (language !== "ru") return n === 1 ? "stage" : "stages";
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "этап";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "этапа";
    return "этапов";
  };

  return (
    <button
      type="button"
      onClick={onOpen}
      data-testid="path-card"
      className="group relative block w-full overflow-hidden rounded-3xl border border-border bg-card text-left shadow-xl"
    >
      <div className="relative aspect-[3/2] w-full">
        <img src={PATH_IMAGE} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-photo/65 via-photo/0 to-photo/30" />
        <svg viewBox="0 0 300 200" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path d={TRAIL} fill="none" stroke="hsl(var(--photo-foreground) / 0.55)" strokeWidth="1.6" strokeDasharray="2 5" strokeLinecap="round" />
          <motion.path
            ref={pathRef}
            d={TRAIL}
            fill="none"
            stroke="hsl(var(--gold))"
            strokeWidth="2.6"
            strokeLinecap="round"
            style={{ filter: "drop-shadow(0 0 4px hsl(var(--gold) / 0.9))" }}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: ratio }}
            transition={{ duration: 1.4, ease: "easeOut" }}
          />
          {marker && (
            <g>
              <motion.circle cx={marker.x} cy={marker.y} fill="hsl(var(--gold) / 0.35)" initial={{ r: 5, opacity: 0.7 }} animate={{ r: [5, 9, 5], opacity: [0.7, 0.15, 0.7] }} transition={{ duration: 2.4, repeat: Infinity }} />
              <circle cx={marker.x} cy={marker.y} r="3.4" fill="hsl(var(--gold))" stroke="hsl(var(--photo-foreground))" strokeWidth="1.2" />
            </g>
          )}
        </svg>
        <span className="absolute grid h-6 w-6 -translate-x-1/2 -translate-y-full place-items-center rounded-full photo-glass" style={{ left: "57%", top: "8%" }}>
          <Flag size={12} />
        </span>

        <div className="absolute inset-x-0 top-0 flex items-start justify-between p-4 text-photo-foreground">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-photo-foreground/70">{t("Мой путь", "My path")}</p>
            <p className="mt-1 text-lg font-bold leading-tight">
              {done === 0
                ? t("Путь начинается с первого шага", "Every path starts with one step")
                : t(`Пройдено ${done} ${stagesWord(done)} из ${total}`, `${done} of ${total} ${stagesWord(done)} covered`)}
            </p>
          </div>
          <ChevronRight size={18} className="mt-1 shrink-0 text-photo-foreground/70 transition-transform group-hover:translate-x-0.5" />
        </div>

      </div>
      <div className="bg-card p-4 text-foreground">
      {recent.length > 0 && (
        <div className="mb-2 flex items-center gap-2">
          <div className="flex -space-x-2">
            {recent.map((p) => <Medal key={p.def.id} tier={p.def.tier} icon={p.def.icon} size={26} />)}
          </div>
          <p className="min-w-0 truncate text-[11px] text-muted-foreground">
            {t("Последний этап:", "Latest stage:")} {t(recent[0].def.titleRu, recent[0].def.titleEn)}
          </p>
        </div>
      )}
      {next ? (
        <div>
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="min-w-0 truncate font-medium">{t("Дальше:", "Next:")} {t(next.def.titleRu, next.def.titleEn)}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{next.value}/{next.target}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
            <motion.div className="h-full rounded-full bg-gold" initial={{ width: 0 }} animate={{ width: `${Math.round(next.ratio * 100)}%` }} transition={{ duration: 0.9, ease: "easeOut" }} />
          </div>
        </div>
      ) : (
        <p className="text-xs font-medium">{t("Вершина достигнута — все этапы пройдены", "Summit reached — every stage is covered")}</p>
      )}
      </div>
    </button>
  );
}
