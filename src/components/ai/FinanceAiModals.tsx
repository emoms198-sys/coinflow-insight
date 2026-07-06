import { useEffect, useState } from "react";
import { AiModal, InsightCard, type Insight } from "./AiInsightCards";
import { useCubeAI, extractJson } from "@/hooks/useCubeAI";

export const FinanceAnalyzeModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { invoke, loading, error } = useCubeAI();
  const [insights, setInsights] = useState<Insight[] | null>(null);
  const [rawText, setRawText] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    setInsights(null);
    setRawText("");
    invoke<{ text: string }>("finance", "analyze").then((r) => {
      if (!r?.text) return;
      const parsed = extractJson<{ insights: Insight[] }>(r.text);
      if (parsed?.insights?.length) setInsights(parsed.insights);
      else setRawText(r.text);
    });
  }, [open, invoke]);

  return (
    <AiModal open={open} onClose={onClose} title="AI Анализ финансов" loading={loading} error={error}>
      {insights?.map((ins, i) => <InsightCard key={i} insight={ins} />)}
      {!insights && rawText && (
        <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">{rawText}</p>
      )}
    </AiModal>
  );
};
