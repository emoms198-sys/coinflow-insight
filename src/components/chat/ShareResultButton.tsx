import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareResultDialog } from "./ShareResultDialog";
import type { ChatResultDraft } from "@/lib/chat/types";

export function ShareResultButton({ draft, variant = "ghost", size = "icon", className }: { draft: ChatResultDraft; variant?: "ghost" | "outline" | "secondary"; size?: "icon" | "sm" | "default"; className?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant={variant} size={size} className={className} onClick={(event) => { event.stopPropagation(); setOpen(true); }} aria-label={`Поделиться: ${draft.title}`} title="Поделиться в Cube Chat"><Share2 size={16} />{size !== "icon" && <span>Поделиться</span>}</Button>
    <span onClick={(event) => event.stopPropagation()}><ShareResultDialog open={open} onOpenChange={setOpen} draft={draft} /></span>
  </>;
}
