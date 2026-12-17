import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useFinance } from "@/contexts/FinanceContext";
import { useProfileProgress, useStoredAchievements } from "@/hooks/useProfile";
import { ACHIEVEMENT_CATEGORIES, type AchievementProgress, type Tier } from "@/lib/profile/achievements";
import { Medal } from "@/components/profile/Medal";

interface AchievementsProps {
  onClose: () => void;
}

const TIERS: { id: Tier; ru: string; en: string }[] = [
  { id: "bronze", ru: "Бронза", en: "Bronze" },
  { id: "silver", ru: "Серебро", en: "Silver" },
  { id: "gold", ru: "Золото", en: "Gold" },
  { id: "emerald", ru: "Изумруд", en: "Emerald" },
];

const Achievements = ({ onClose }: AchievementsProps) => {
  const { t, language } = useFinance();
  const { progress, ready, error, refetch } = useProfileProgress();
  const stored = useStoredAchievements();
  const [selected, setSelected] = useState<AchievementProgress | null>(null);

  const unlockedAt = new Map((stored.data ?? []).map((row) => [row.achievement_id, row.unlocked_at]));
  const total = progress.length;
  const unlocked = progress.filter((p) => unlockedAt.has(p.def.id)).length;
  const share = total ? unlocked / total : 0;
  const loading = !ready || stored.isLoading;
  const failed = error || stored.isError;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "long", year: "numeric" });

  const selectedDate = selected ? unlockedAt.get(selected.def.id) : undefined;
  const selectedTier = selected ? TIERS.find((tier) => tier.id === selected.def.tier)! : null;

  return (
    <div className="px-5 pt-8 pb-28 max-w-md mx-auto space-y-6" data-testid="achievements-screen">
      <div className="flex items-center gap-3">
        <button onClick={onClose} aria-label={t("Назад", "Back")} className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-foreground">{t("Достижения", "Achievements")}</h1>
          <p className="text-xs text-muted-foreground">{t("Коллекция наград за реальные результаты", "Awards for real results")}</p>
        </div>
      </div>

      {failed ? (
        <div className="card-glass p-6 text-center space-y-3">
          <p className="text-sm text-foreground">{t("Не удалось загрузить достижения.", "Could not load achievements.")}</p>
          <Button variant="secondary" onClick={() => { refetch(); stored.refetch(); }}>{t("Повторить", "Retry")}</Button>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          <Skeleton className="h-40 w-full rounded-3xl" />
          <div className="grid grid-cols-3 gap-3">
            {Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
          </div>
        </div>
      ) : (
        <>
          {/* Trophy case */}
          <div className="relative overflow-hidden rounded-3xl bg-photo p-5 text-photo-foreground shadow-xl">
            <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-gold/25 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-primary/25 blur-3xl" />
            <div className="relative flex items-center gap-4">
              <div className="relative h-24 w-24 shrink-0">
                <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
                  <circle cx="50" cy="50" r="43" fill="none" stroke="hsl(var(--photo-foreground) / 0.14)" strokeWidth="7" />
                  <motion.circle
                    cx="50" cy="50" r="43" fill="none" stroke="hsl(var(--gold))" strokeWidth="7" strokeLinecap="round"
                    style={{ filter: "drop-shadow(0 0 6px hsl(var(--gold) / 0.7))" }}
                    initial={{ pathLength: 0 }} animate={{ pathLength: share }} transition={{ duration: 1.1, ease: "easeOut" }}
                  />
                </svg>
                <div className="absolute inset-0 grid place-items-center">
                  <span className="text-2xl font-extrabold tabular-nums" data-testid="achievements-count">{unlocked}</span>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-gold">{t("Моя коллекция", "My collection")}</p>
                <p className="mt-1 text-lg font-bold leading-tight">{t(`${unlocked} из ${total} наград`, `${unlocked} of ${total} awards`)}</p>
                <p className="mt-1 text-xs text-photo-foreground/65">
                  {unlocked === 0
                    ? t("Первая награда ждёт за первым действием в Cube", "Your first award is one action away")
                    : t("Каждая награда — пройденный этап твоего пути", "Each award is a stage of your path")}
                </p>
              </div>
            </div>
            <div className="relative mt-4 grid grid-cols-4 gap-2">
              {TIERS.map((tier) => {
                const list = progress.filter((p) => p.def.tier === tier.id);
                const got = list.filter((p) => unlockedAt.has(p.def.id)).length;
                return (
                  <div key={tier.id} className="flex flex-col items-center gap-1 rounded-2xl photo-glass py-2">
                    <Medal tier={tier.id} icon="star" size={30} locked={got === 0} />
                    <span className="text-[10px] text-photo-foreground/70">{t(tier.ru, tier.en)}</span>
                    <span className="text-xs font-semibold tabular-nums">{got}/{list.length}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {ACHIEVEMENT_CATEGORIES.map((category) => {
            const list = progress.filter((p) => p.def.category === category.id);
            const got = list.filter((p) => unlockedAt.has(p.def.id)).length;
            return (
              <section key={category.id} className="space-y-3">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-sm font-semibold text-foreground">{t(category.ru, category.en)}</h2>
                  <span className="text-xs tabular-nums text-muted-foreground">{got}/{list.length}</span>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  {list.map((item, index) => {
                    const isUnlocked = unlockedAt.has(item.def.id);
                    return (
                      <motion.button
                        key={item.def.id}
                        type="button"
                        onClick={() => setSelected(item)}
                        data-testid={`achievement-${item.def.id}`}
                        data-unlocked={isUnlocked}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.04 }}
                        whileTap={{ scale: 0.96 }}
                        className={`card-glass flex min-w-0 flex-col items-center gap-2 px-2 py-3 text-center ${isUnlocked ? "" : "bg-secondary/40"}`}
                      >
                        <Medal tier={item.def.tier} icon={item.def.icon} size={58} locked={!isUnlocked} />
                        <span className={`line-clamp-2 min-h-[2rem] text-[11px] font-semibold leading-tight ${isUnlocked ? "text-foreground" : "text-muted-foreground"}`}>
                          {t(item.def.titleRu, item.def.titleEn)}
                        </span>
                        {!isUnlocked && (
                          <span className="w-full space-y-1">
                            <span className="block h-1 overflow-hidden rounded-full bg-secondary">
                              <span className="block h-full rounded-full bg-primary/70" style={{ width: `${Math.round(item.ratio * 100)}%` }} />
                            </span>
                            <span className="block text-[10px] tabular-nums text-muted-foreground">{item.value}/{item.target}</span>
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent className="max-w-sm">
          {selected && selectedTier && (
            <div className="flex flex-col items-center text-center" data-testid="achievement-detail">
              <motion.div
                key={selected.def.id}
                initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
                animate={{ scale: 1, opacity: 1, rotate: 0 }}
                transition={{ type: "spring", stiffness: 180, damping: 14 }}
                className="my-2"
              >
                <Medal tier={selected.def.tier} icon={selected.def.icon} size={136} locked={!selectedDate} />
              </motion.div>
              <DialogHeader className="items-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">{t(selectedTier.ru, selectedTier.en)}</p>
                <DialogTitle className="text-center text-xl">{t(selected.def.titleRu, selected.def.titleEn)}</DialogTitle>
                <DialogDescription className="text-center">{t(selected.def.ruleRu, selected.def.ruleEn)}</DialogDescription>
              </DialogHeader>
              <div className="mt-4 w-full space-y-1.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{t("Прогресс", "Progress")}</span>
                  <span className="tabular-nums">{selectedDate ? selected.target : selected.value}/{selected.target}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-secondary">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${selectedDate ? 100 : Math.round(selected.ratio * 100)}%` }} />
                </div>
              </div>
              <p className="mt-4 text-sm font-medium text-foreground">
                {selectedDate
                  ? t(`Получена ${formatDate(selectedDate)}`, `Earned on ${formatDate(selectedDate)}`)
                  : t("Ещё не получена", "Not earned yet")}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Achievements;
