import { useId } from "react";
import {
  BookOpen, CheckCircle2, Compass, Crown, Dumbbell, Flag, Flame, Footprints, GraduationCap, KeyRound, Languages,
  Library, ListChecks, Lock, Medal as MedalIcon, Mountain, Network, PenLine, Rocket, Sparkles, Star, Target, Trophy, Wallet, Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { AchievementIcon, Tier } from "@/lib/profile/achievements";

const ICONS: Record<AchievementIcon, LucideIcon> = {
  footprints: Footprints, target: Target, dumbbell: Dumbbell, medal: MedalIcon, crown: Crown, flame: Flame, mountain: Mountain,
  wallet: Wallet, compass: Compass, key: KeyRound, sparkles: Sparkles, flag: Flag, trophy: Trophy,
  book: BookOpen, languages: Languages, library: Library, graduation: GraduationCap, star: Star,
  check: CheckCircle2, list: ListChecks, rocket: Rocket, zap: Zap, pen: PenLine, network: Network,
};

// Scalloped outer edge, like a struck medal.
const ROSETTE = (() => {
  const points = 18;
  let d = "";
  for (let i = 0; i < points * 2; i++) {
    const angle = (Math.PI * i) / points - Math.PI / 2;
    const r = i % 2 === 0 ? 49 : 44.5;
    d += `${i === 0 ? "M" : "L"}${(50 + r * Math.cos(angle)).toFixed(2)},${(50 + r * Math.sin(angle)).toFixed(2)}`;
  }
  return `${d}Z`;
})();

/** Literal class names so the stylesheet keeps every metal. */
export const TIER_CLASS: Record<Tier, string> = {
  gold: "medal-gold",
  silver: "medal-silver",
  bronze: "medal-bronze",
  emerald: "medal-emerald",
};

interface MedalProps {
  tier: Tier;
  icon: AchievementIcon;
  size?: number;
  locked?: boolean;
  className?: string;
}

/** A collectible award: metal rosette, engraved ring and an embossed symbol. */
export function Medal({ tier, icon, size = 64, locked = false, className }: MedalProps) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const Icon = ICONS[icon];
  return (
    <div
      className={cn("medal", TIER_CLASS[tier], locked ? "medal-locked" : "medal-earned", className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="block">
        <defs>
          <linearGradient id={`${id}r`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="hsl(var(--m-light))" />
            <stop offset="0.35" stopColor="hsl(var(--m-mid))" />
            <stop offset="0.6" stopColor="hsl(var(--m-dark))" />
            <stop offset="0.82" stopColor="hsl(var(--m-mid))" />
            <stop offset="1" stopColor="hsl(var(--m-light))" />
          </linearGradient>
          <radialGradient id={`${id}f`} cx="0.35" cy="0.28" r="0.9">
            <stop offset="0" stopColor="hsl(var(--m-light))" />
            <stop offset="0.45" stopColor="hsl(var(--m-mid))" />
            <stop offset="1" stopColor="hsl(var(--m-dark))" />
          </radialGradient>
          <radialGradient id={`${id}p`} cx="0.4" cy="0.3" r="0.85">
            <stop offset="0" stopColor="hsl(var(--m-dark))" />
            <stop offset="1" stopColor="hsl(var(--m-plate))" />
          </radialGradient>
        </defs>
        <path d={ROSETTE} fill={`url(#${id}r)`} />
        <circle cx="50" cy="50" r="41" fill={`url(#${id}f)`} stroke="hsl(var(--m-dark))" strokeWidth="0.8" />
        <circle cx="50" cy="50" r="36.5" fill="none" stroke="hsl(var(--m-dark))" strokeOpacity="0.55" strokeWidth="0.7" />
        <circle cx="50" cy="50" r="33.5" fill="none" stroke="hsl(var(--m-light))" strokeOpacity="0.7" strokeWidth="1.1" strokeDasharray="0.6 3.2" strokeLinecap="round" />
        <circle cx="50" cy="50" r="29.5" fill={`url(#${id}p)`} stroke="hsl(var(--m-light))" strokeOpacity="0.55" strokeWidth="0.9" />
        <path d="M22 40 A30 30 0 0 1 62 21" fill="none" stroke="hsl(var(--m-light))" strokeOpacity="0.55" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      <Icon
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        size={Math.round(size * 0.34)}
        strokeWidth={1.9}
        style={{ color: "hsl(var(--m-ink))" }}
      />
      {locked && (
        <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-card border border-border text-muted-foreground" style={{ width: size * 0.34, height: size * 0.34 }}>
          <Lock size={Math.max(9, Math.round(size * 0.17))} />
        </span>
      )}
    </div>
  );
}
