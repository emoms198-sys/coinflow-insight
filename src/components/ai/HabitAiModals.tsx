import { useEffect, useState } from "react";
import { AiModal, InsightCard, type Insight } from "./AiInsightCards";
import { useCubeAI, extractJson } from "@/hooks/useCubeAI";

// Simple markdown-lite renderer (bold, lists, headings) — enough for coach output
const renderMd = (text: string) => {
  const lines = text.split("\n");
  return lines.map((raw, i) => {
    const line = raw.trimEnd();
    if (!line.trim()) return <div key={i} className="h-2" />;
    const bold = line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    if (/^#{1,3}\s+/.test(line)) {
      return (
        <p key={i} className="text-sm font-bold text-foreground" dangerouslySetInnerHTML={{ __html: bold.replace(/^#{1,3}\s+/, "") }} />
      );
    }
    if (/^[-*]\s+/.test(line)) {
      return (
        <p
          key={i}
          className="text-xs text-muted-foreground leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-primary"
          dangerouslySetInnerHTML={{ __html: bold.replace(/^[-*]\s+/, "") }}
        />
      );
    }
    return <p key={i} className="text-xs text-muted-foreground leading-relaxed" dangerouslySetInnerHTML={{ __html: bold }} />;
  });
};

// Analyze all habits — expects JSON { insights: Insight[] }
export const HabitAnalyzeModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { invoke, loading, error } = useCubeAI();
  const [insights, setInsights] = useState<Insight[] | null>(null);
  const [rawText, setRawText] = useState<string>("");

  useEffect(() => {
    if (!open) return;
    setInsights(null);
    setRawText("");
    invoke<{ text: string }>("habits", "analyze").then((r) => {
      if (!r?.text) return;
      const parsed = extractJson<{ insights: Insight[] }>(r.text);
      if (parsed?.insights?.length) setInsights(parsed.insights);
      else setRawText(r.text);
    });
  }, [open, invoke]);

  return (
    <AiModal open={open} onClose={onClose} title="AI Coach — привычки" loading={loading} error={error}>
      {insights?.map((ins, i) => <InsightCard key={i} insight={ins} />)}
      {!insights && rawText && <div className="space-y-1">{renderMd(rawText)}</div>}
    </AiModal>
  );
};

// Per-habit coach content
export const HabitCoachModal = ({
  open,
  onClose,
  habitName,
}: {
  open: boolean;
  onClose: () => void;
  habitName: string;
}) => {
  const { invoke, loading, error } = useCubeAI();
  const [text, setText] = useState("");

  useEffect(() => {
    if (!open || !habitName) return;
    setText("");
    invoke<{ text: string }>("habits", "coach", { habit: habitName }).then((r) => {
      if (r?.text) setText(r.text);
    });
  }, [open, habitName, invoke]);

  return (
    <AiModal open={open} onClose={onClose} title={habitName} loading={loading} error={error}>
      <div className="space-y-1">{renderMd(text)}</div>
    </AiModal>
  );
};
