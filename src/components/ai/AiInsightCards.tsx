import { AnimatePresence, motion } from "framer-motion";
import { X, Loader2, AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { ReactNode } from "react";

type Severity = "good" | "warn" | "bad" | string;
export type Insight = { title: string; body: string; severity?: Severity };

const styleFor = (s?: Severity) => {
  switch (s) {
    case "good":
      return { border: "border-income/40", bg: "bg-income/5", icon: <CheckCircle2 size={16} className="text-income" /> };
    case "warn":
      return { border: "border-warning/40", bg: "bg-warning/5", icon: <AlertTriangle size={16} className="text-warning" /> };
    case "bad":
      return { border: "border-expense/60", bg: "bg-expense/5", icon: <AlertTriangle size={16} className="text-expense" /> };
    default:
      return { border: "border-border", bg: "bg-secondary/40", icon: <Info size={16} className="text-primary" /> };
  }
};

export const InsightCard = ({ insight }: { insight: Insight }) => {
  const s = styleFor(insight.severity);
  return (
    <div className={`rounded-2xl border ${s.border} ${s.bg} p-3 space-y-1`}>
      <div className="flex items-center gap-2">
        {s.icon}
        <p className="text-sm font-bold text-foreground">{insight.title}</p>
      </div>
      <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">{insight.body}</p>
    </div>
  );
};

export const AiModal = ({
  open,
  onClose,
  title,
  loading,
  error,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  loading?: boolean;
  error?: string | null;
  children?: ReactNode;
  footer?: ReactNode;
}) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="w-full max-w-md bg-card rounded-3xl p-5 space-y-3 max-h-[88vh] overflow-y-auto overflow-x-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-lg">🤖</span>
              <h3 className="text-base font-bold text-foreground">{title}</h3>
            </div>
            <button onClick={onClose} className="p-1 text-muted-foreground hover:text-foreground">
              <X size={18} />
            </button>
          </div>

          {loading && (
            <div className="flex flex-col items-center gap-2 py-8 text-muted-foreground">
              <Loader2 size={22} className="animate-spin text-primary" />
              <p className="text-xs">Cube AI думает…</p>
            </div>
          )}

          {error && !loading && <p className="text-sm text-expense">{error}</p>}

          {!loading && !error && <div className="space-y-2">{children}</div>}

          {footer && <div className="pt-2">{footer}</div>}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);
