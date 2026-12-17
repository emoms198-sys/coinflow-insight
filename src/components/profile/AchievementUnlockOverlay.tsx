import { AnimatePresence, motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Medal, TIER_CLASS } from "./Medal";
import { ACHIEVEMENTS } from "@/lib/profile/achievements";
import { useFinance } from "@/contexts/FinanceContext";

const PARTICLES = Array.from({ length: 16 }, (_, i) => {
  const angle = (Math.PI * 2 * i) / 16;
  const distance = 110 + (i % 3) * 26;
  return { x: Math.cos(angle) * distance, y: Math.sin(angle) * distance, delay: 0.25 + (i % 4) * 0.05, size: 4 + (i % 3) * 2 };
});

/** Celebration shown once when new awards are saved. */
export function AchievementUnlockOverlay({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const { t } = useFinance();
  const defs = ids.map((id) => ACHIEVEMENTS.find((a) => a.id === id)).filter(Boolean) as typeof ACHIEVEMENTS;
  const main = defs[0];
  const rest = defs.slice(1);

  return (
    <AnimatePresence>
      {main && (
        <motion.div
          key="unlock"
          role="dialog"
          aria-modal="true"
          aria-label={t("Новая награда", "New award")}
          data-testid="achievement-unlock"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-photo/85 backdrop-blur-md px-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <div className="relative flex w-full max-w-xs flex-col items-center text-center text-photo-foreground" onClick={(e) => e.stopPropagation()}>
            <div className={`medal-vars ${TIER_CLASS[main.tier]} relative grid h-52 w-52 place-items-center`}>
              <motion.div
                className="absolute inset-0 rounded-full"
                style={{ background: "conic-gradient(from 0deg, hsl(var(--m-mid) / 0), hsl(var(--m-mid) / 0.45), hsl(var(--m-mid) / 0), hsl(var(--m-light) / 0.4), hsl(var(--m-mid) / 0), hsl(var(--m-mid) / 0.45), hsl(var(--m-mid) / 0))", filter: "blur(14px)" }}
                initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
                animate={{ opacity: 1, scale: 1.15, rotate: 360 }}
                transition={{ opacity: { duration: 0.6 }, scale: { duration: 0.8 }, rotate: { duration: 14, repeat: Infinity, ease: "linear" } }}
              />
              {PARTICLES.map((p, i) => (
                <motion.span
                  key={i}
                  className="absolute rounded-full"
                  style={{ width: p.size, height: p.size, background: "hsl(var(--m-light))", boxShadow: "0 0 10px hsl(var(--m-mid))" }}
                  initial={{ x: 0, y: 0, opacity: 0 }}
                  animate={{ x: p.x, y: p.y, opacity: [0, 1, 0] }}
                  transition={{ duration: 1.6, delay: p.delay, ease: "easeOut" }}
                />
              ))}
              <motion.div
                initial={{ scale: 0.2, rotate: -25, opacity: 0 }}
                animate={{ scale: 1, rotate: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 160, damping: 13, delay: 0.1 }}
              >
                <Medal tier={main.tier} icon={main.icon} size={148} />
              </motion.div>
            </div>

            <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45 }} className="mt-2 w-full">
              <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-gold">
                {rest.length ? t(`Новых наград: ${defs.length}`, `${defs.length} new awards`) : t("Новая награда", "New award")}
              </p>
              <h2 className="mt-2 text-2xl font-bold">{t(main.titleRu, main.titleEn)}</h2>
              <p className="mt-1 text-sm text-photo-foreground/75">{t(main.ruleRu, main.ruleEn)}</p>

              {rest.length > 0 && (
                <div className="mt-5 flex flex-wrap items-start justify-center gap-3">
                  {rest.slice(0, 8).map((def) => (
                    <div key={def.id} className="flex w-14 flex-col items-center gap-1">
                      <Medal tier={def.tier} icon={def.icon} size={40} />
                      <span className="text-[9px] leading-tight text-photo-foreground/70">{t(def.titleRu, def.titleEn)}</span>
                    </div>
                  ))}
                  {rest.length > 8 && <span className="self-center text-xs text-photo-foreground/70">+{rest.length - 8}</span>}
                </div>
              )}

              <Button className="mt-7 w-full" onClick={onClose}>{t("Отлично", "Great")}</Button>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
