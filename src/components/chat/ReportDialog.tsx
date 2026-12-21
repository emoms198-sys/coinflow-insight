import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** Asks for the reason of a complaint and hands it to the caller. */
export function ReportDialog({ open, onOpenChange, title, onSubmit }: { open: boolean; onOpenChange: (open: boolean) => void; title: string; onSubmit: (reason: string) => Promise<void> | void }) {
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  useEffect(() => { if (open) setReason(""); }, [open]);
  const submit = async () => {
    setSending(true);
    await onSubmit(reason.trim());
    setSending(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>Опишите, что нарушает правила. Жалобу увидит только команда Cube.</DialogDescription>
        </DialogHeader>
        <Textarea value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} placeholder="Причина жалобы" aria-label="Причина жалобы" />
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Отмена</Button>
          <Button onClick={submit} disabled={!reason.trim() || sending}>Отправить жалобу</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
