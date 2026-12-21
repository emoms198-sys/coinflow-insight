import { useState, type ReactNode } from "react";
import { ArrowLeft, Flag, Star } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { marketError } from "@/lib/market/catalog";

export function ViewShell({ title, onBack, actions, children, className, testId }: { title: string; onBack: () => void; actions?: ReactNode; children: ReactNode; className?: string; testId?: string }) {
  return (
    <div className={`flex h-full min-h-0 flex-col ${className ?? "bg-background"}`} data-testid={testId}>
      <header className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-5">
        <button type="button" onClick={onBack} aria-label="Назад" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-foreground/5 text-inherit hover:bg-foreground/10"><ArrowLeft size={19} /></button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h1>
        {actions}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto pb-28">{children}</div>
    </div>
  );
}

export function Stars({ value, onChange, label, size = 16 }: { value: number; onChange?: (value: number) => void; label: string; size?: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" role={onChange ? "radiogroup" : "img"} aria-label={`${label}: ${value} из 5`}>
      {[1, 2, 3, 4, 5].map((n) => onChange
        ? <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${label}: ${n}`} onClick={() => onChange(n)}><Star size={size} className={n <= value ? "fill-gold text-gold" : "text-muted-foreground"} /></button>
        : <Star key={n} size={size} className={n <= Math.round(value) ? "fill-gold text-gold" : "text-muted-foreground/50"} />)}
    </span>
  );
}

const REASONS = ["Запрещённый товар или услуга", "Мошенничество", "Недостоверная информация", "Оскорбительное содержание", "Спам", "Другое"];

/** A complaint about a listing, a shop or a review; it goes to the moderators. */
export function ReportButton({ target, label = "Пожаловаться", className }: { target: { listing_id?: string; shop_id?: string; review_id?: string }; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.from("market_reports").insert({ ...target, reason, details: details.trim() } as never);
    setBusy(false);
    if (error) { toast.error(marketError(error.message)); return; }
    toast.success("Жалоба отправлена модераторам");
    setOpen(false); setDetails("");
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className ?? "inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"}><Flag size={13} /> {label}</button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-sm rounded-3xl">
          <DialogHeader><DialogTitle>Жалоба</DialogTitle></DialogHeader>
          <div className="space-y-2" role="radiogroup" aria-label="Причина жалобы">
            {REASONS.map((item) => <button key={item} type="button" role="radio" aria-checked={reason === item} onClick={() => setReason(item)} className={`w-full rounded-xl border px-3 py-2 text-left text-sm ${reason === item ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground"}`}>{item}</button>)}
          </div>
          <textarea className="market-input min-h-20" maxLength={1000} placeholder="Подробности (необязательно)" aria-label="Подробности жалобы" value={details} onChange={(e) => setDetails(e.target.value)} />
          <button type="button" onClick={send} disabled={busy} className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">Отправить жалобу</button>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="block space-y-1 text-xs font-medium text-muted-foreground"><span>{label}</span>{children}{hint && <span className="block text-[11px] font-normal">{hint}</span>}</label>;
}
