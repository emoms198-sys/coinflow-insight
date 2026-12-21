import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { History } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";

export const paymentHistoryKey = (kind: "debt" | "goal", id: string) => ["finance-payments", kind, id];

/** The recorded payments of one debt or the contributions of one goal, newest first. */
export function PaymentHistory({ kind, id, paid }: { kind: "debt" | "goal"; id: string; paid: number }) {
  const { t, fmt, currency, language } = useFinance();
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useQuery({
    queryKey: [...paymentHistoryKey(kind, id), paid],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await supabase.from("finance_payments").select("id, amount, created_at")
        .eq(kind === "debt" ? "debt_id" : "goal_id", id).order("created_at", { ascending: false }).order("id").limit(100);
      if (error) throw error;
      return data;
    },
  });
  const recorded = (data ?? []).reduce((sum, row) => sum + Number(row.amount), 0);
  const earlier = Math.max(0, Math.round(paid - recorded));
  return (
    <div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground" data-testid={`history-toggle-${id}`}>
        <History size={12} /> {kind === "debt" ? t("История погашения", "Payment history") : t("История взносов", "Contribution history")}
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 space-y-1 overflow-hidden" data-testid={`history-${id}`}>
            {isLoading && <li className="text-[11px] text-muted-foreground">{t("Загрузка…", "Loading…")}</li>}
            {isError && <li className="text-[11px] text-expense">{t("Не удалось загрузить историю", "Could not load the history")}</li>}
            {data?.map((row) => (
              <li key={row.id} className="flex items-center justify-between rounded-xl bg-background/50 px-3 py-1.5 text-[11px]">
                <span className="font-semibold text-foreground">+{currency}{fmt(Number(row.amount))}</span>
                <span className="text-muted-foreground">{new Date(row.created_at).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", year: "numeric" })}</span>
              </li>
            ))}
            {data && earlier > 0 && (
              <li className="flex items-center justify-between rounded-xl bg-background/50 px-3 py-1.5 text-[11px] text-muted-foreground">
                <span>+{currency}{fmt(earlier)}</span><span>{t("внесено ранее, без дат", "added earlier, no dates")}</span>
              </li>
            )}
            {data && data.length === 0 && earlier === 0 && <li className="text-[11px] text-muted-foreground">{t("Платежей пока нет", "No payments yet")}</li>}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
