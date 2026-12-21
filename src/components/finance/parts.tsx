import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, animate, motion } from "framer-motion";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export type FinTone = "debt" | "goal" | "social" | "archive";
// Literal class names, so the stylesheet keeps every tone.
const TONE_CLASS: Record<FinTone, string> = { debt: "fin-debt", goal: "fin-goal", social: "fin-social", archive: "fin-archive" };

/** A number that counts up to its value when it changes. */
export function AnimatedNumber({ value, format }: { value: number; format: (value: number) => string }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    const controls = animate(shown, value, { duration: 0.6, ease: "easeOut", onUpdate: (v) => setShown(v) });
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return <span className="tabular-nums">{format(Math.round(shown))}</span>;
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="fin-track" role="progressbar" aria-label={label} aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="fin-bar" initial={{ width: 0 }} animate={{ width: `${percent}%` }} transition={{ duration: 0.7, ease: "easeOut" }} />
    </div>
  );
}

export function FinSection({ id, tone, icon: Icon, title, summary, badge, open, onToggle, children }: {
  id: string; tone: FinTone; icon: LucideIcon; title: string; summary: ReactNode; badge?: number; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <section className={`${TONE_CLASS[tone]} fin-card overflow-hidden`} data-testid={`fin-section-${id}`}>
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`fin-panel-${id}`} className="flex w-full items-center gap-3 p-4 text-left">
        <span className="fin-icon"><Icon size={20} /></span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[15px] font-bold text-foreground">{title}</span>
            {!!badge && <span className="fin-solid rounded-full px-1.5 text-[10px] font-bold leading-4" data-testid={`fin-badge-${id}`}>{badge}</span>}
          </span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground" data-testid={`fin-summary-${id}`}>{summary}</span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }} transition={{ duration: 0.25 }} className="text-muted-foreground"><ChevronDown size={18} /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div id={`fin-panel-${id}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: "easeOut" }} className="overflow-hidden">
            <div className="space-y-3 px-4 pb-4">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function ConfirmDialog({ open, title, description, confirmLabel, cancelLabel, onConfirm, onClose }: {
  open: boolean; title: string; description?: string; confirmLabel: string; cancelLabel: string; onConfirm: () => void; onClose: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <AlertDialogContent className="max-w-xs rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={onConfirm}>{confirmLabel}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">{children}</p>;
}
