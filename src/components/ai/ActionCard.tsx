import { useState } from "react";
import { AlertTriangle, ArrowUpRight, Check, Loader2, Pencil, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AgentAction } from "@/lib/ai/agent";

const STATUS: Record<AgentAction["status"], { label: string; tone: string }> = {
  done: { label: "Выполнено", tone: "text-primary" },
  failed: { label: "Не выполнено", tone: "text-destructive" },
  pending: { label: "Ждёт подтверждения", tone: "text-foreground" },
  running: { label: "Выполняется…", tone: "text-muted-foreground" },
  rejected: { label: "Отклонено", tone: "text-muted-foreground" },
  undone: { label: "Отменено", tone: "text-muted-foreground" },
};

interface Props {
  action: AgentAction;
  onConfirm: (approve: boolean) => Promise<void>;
  onUndo: () => Promise<void>;
  onOpen: () => void;
  onEdit: () => void;
}

/** A record the assistant created, changed or wants to change, with the actions the user can take on it. */
export function ActionCard({ action, onConfirm, onUndo, onOpen, onEdit }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, fn: () => Promise<void>) => { setBusy(key); try { await fn(); } finally { setBusy(null); } };
  const status = STATUS[action.status] ?? STATUS.done;
  const card = action.card;
  const inactive = action.status === "undone" || action.status === "rejected";

  return (
    <div data-testid="ai-action-card" data-status={action.status} className={`rounded-xl border bg-card/80 backdrop-blur px-3 py-2.5 text-sm ${action.status === "pending" ? "border-primary/60" : action.status === "failed" ? "border-destructive/50" : "border-border"} ${inactive ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className={`font-medium text-foreground break-words ${inactive ? "line-through" : ""}`}>{card?.title ?? action.summary}</p>
          {card?.subtitle && <p className="text-xs text-muted-foreground break-words mt-0.5">{card.subtitle}</p>}
        </div>
        <span className={`shrink-0 inline-flex items-center gap-1 text-[11px] font-medium ${status.tone}`}>
          {action.status === "done" && <Check size={12} />}
          {action.status === "failed" && <AlertTriangle size={12} />}
          {action.status === "running" && <Loader2 size={12} className="animate-spin" />}
          {status.label}
        </span>
      </div>
      {!!card?.items?.length && (
        <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
          {card.items.map((item, index) => <li key={index} className="break-words">{item}</li>)}
        </ul>
      )}
      {action.status === "failed" && action.error && <p className="mt-1.5 text-xs text-destructive break-words">{action.error}</p>}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {action.status === "pending" && (
          <>
            <Button size="sm" className="h-8" disabled={!!busy} onClick={() => run("confirm", () => onConfirm(true))}>
              {busy === "confirm" ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}Подтвердить
            </Button>
            <Button size="sm" variant="outline" className="h-8" disabled={!!busy} onClick={() => run("reject", () => onConfirm(false))}>
              <X size={14} />Отклонить
            </Button>
          </>
        )}
        {action.status === "done" && card && card.screen !== "ai_chat" && (
          <Button size="sm" variant="secondary" className="h-8" onClick={onOpen}><ArrowUpRight size={14} />Открыть</Button>
        )}
        {action.status === "done" && card && !["message", "settings", "memory"].includes(card.kind) && (
          <Button size="sm" variant="ghost" className="h-8" onClick={onEdit}><Pencil size={14} />Изменить</Button>
        )}
        {action.undoable && (
          <Button size="sm" variant="ghost" className="h-8" disabled={!!busy} onClick={() => run("undo", onUndo)}>
            {busy === "undo" ? <Loader2 size={14} className="animate-spin" /> : <Undo2 size={14} />}Отменить действие
          </Button>
        )}
      </div>
    </div>
  );
}
