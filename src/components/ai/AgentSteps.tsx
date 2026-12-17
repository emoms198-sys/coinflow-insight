import { AlertTriangle, Check, Loader2 } from "lucide-react";
import type { AgentStep } from "@/lib/ai/agent";

/** The real stages of the request as the server reports them. */
export function AgentSteps({ steps, live }: { steps: AgentStep[]; live?: boolean }) {
  if (!steps.length) {
    return live ? <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" />Отправляю запрос…</div> : null;
  }
  return (
    <ol data-testid="ai-steps" className="space-y-1 text-xs text-muted-foreground" aria-live="polite">
      {steps.map((step, index) => (
        <li key={index} className="flex items-center gap-1.5">
          {step.state === "active" ? <Loader2 size={12} className="animate-spin text-primary shrink-0" /> : step.state === "error" ? <AlertTriangle size={12} className="text-destructive shrink-0" /> : <Check size={12} className="text-primary shrink-0" />}
          <span className={step.state === "active" ? "text-foreground" : ""}>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}
