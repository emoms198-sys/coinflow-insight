import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AiModal } from "./AiInsightCards";
import { useCubeAI, extractJson } from "@/hooks/useCubeAI";

type Question = { q: string; options: string[]; correct: number; level: string };
type EvalResult = { level: string; summary: string; plan: string[]; focusGrammar?: string[]; firstWords?: string[] };

export const EnglishLevelTestModal = ({ open, onClose }: { open: boolean; onClose: () => void }) => {
  const { invoke } = useCubeAI();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<EvalResult | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setQuestions(null);
    setCurrent(0);
    setAnswers([]);
    setSelected(null);
    setResult(null);
    setError(null);
    setLoading(true);
    invoke<{ text: string }>("english", "test").then((r) => {
      setLoading(false);
      if (!r?.text) {
        setError("Не удалось загрузить тест");
        return;
      }
      const parsed = extractJson<{ questions: Question[] }>(r.text);
      if (!parsed?.questions?.length) {
        setError("Некорректный ответ AI");
        return;
      }
      setQuestions(parsed.questions);
    });
  }, [open, invoke]);

  const finish = async (finalAnswers: number[]) => {
    setEvaluating(true);
    const r = await invoke<{ text: string }>("english", "evaluate", {
      answers: finalAnswers,
      questions: questions?.map((q) => ({ q: q.q, correct: q.correct, level: q.level })),
    });
    if (r?.text) {
      const parsed = extractJson<EvalResult>(r.text);
      if (parsed) {
        setResult(parsed);
        try { localStorage.setItem("english_level", parsed.level); } catch {}
        // fire-and-forget: create personalized 30-day plan
        invoke("english", "plan_create", { level: parsed.level }).finally(() => {
          window.dispatchEvent(new CustomEvent("english-plan-ready"));
        });
      } else setError("Не удалось разобрать результат");
    }
    setEvaluating(false);
  };

  const submit = () => {
    if (selected === null || !questions) return;
    const next = [...answers, selected];
    setAnswers(next);
    setSelected(null);
    if (current + 1 >= questions.length) {
      try { localStorage.setItem("english_level_test_done", "1"); } catch {}
      finish(next);
    } else {
      setCurrent(current + 1);
    }
  };

  return (
    <AiModal open={open} onClose={onClose} title="Тест уровня английского" loading={loading} error={error}>
      <div className="flex flex-col items-center gap-1 pb-2">
        <div className="w-16 h-16 rounded-3xl bg-primary/15 flex items-center justify-center text-4xl shadow-inner">
          🦉
        </div>
        <span className="text-[10px] font-bold text-green-500">Cube English AI</span>
      </div>
      {evaluating && (
        <div className="flex flex-col items-center gap-2 py-6 text-muted-foreground">
          <Loader2 size={22} className="animate-spin text-primary" />
          <p className="text-xs">Анализирую результаты…</p>
        </div>
      )}
      {result && (
        <div className="space-y-3">
          <div className="text-center py-3 bg-primary/10 rounded-2xl">
            <p className="text-xs text-muted-foreground">Твой уровень</p>
            <p className="text-3xl font-extrabold text-primary">{result.level}</p>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">{result.summary}</p>
          {result.plan?.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-bold text-foreground">План обучения</p>
              {result.plan.map((s, i) => (
                <p key={i} className="text-xs text-muted-foreground pl-3 relative before:content-['→'] before:absolute before:left-0 before:text-primary">
                  {s}
                </p>
              ))}
            </div>
          )}
          {result.focusGrammar && result.focusGrammar.length > 0 && (
            <div>
              <p className="text-xs font-bold text-foreground mb-1">Грамматика</p>
              <div className="flex flex-wrap gap-1">
                {result.focusGrammar.map((g, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-foreground">{g}</span>
                ))}
              </div>
            </div>
          )}
          {result.firstWords && result.firstWords.length > 0 && (
            <div>
              <p className="text-xs font-bold text-foreground mb-1">Начни с этих слов</p>
              <div className="flex flex-wrap gap-1">
                {result.firstWords.map((w, i) => (
                  <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary">{w}</span>
                ))}
              </div>
            </div>
          )}
          <button
            onClick={onClose}
            className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            Начать учиться
          </button>
        </div>
      )}
      {questions && !result && !evaluating && (
        <div className="space-y-3">
          <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
            <div className="h-full bg-primary transition-all" style={{ width: `${((current) / questions.length) * 100}%` }} />
          </div>
          <p className="text-[10px] text-muted-foreground">
            Вопрос {current + 1} из {questions.length} · {questions[current].level}
          </p>
          <p className="text-sm font-semibold text-foreground">{questions[current].q}</p>
          <div className="space-y-2">
            {questions[current].options.map((opt, i) => (
              <button
                key={i}
                onClick={() => setSelected(i)}
                className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors border ${
                  selected === i ? "bg-primary/15 border-primary text-foreground" : "bg-secondary border-transparent text-foreground/90"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
          <button
            onClick={submit}
            disabled={selected === null}
            className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-40"
          >
            {current + 1 >= questions.length ? "Завершить тест" : "Дальше"}
          </button>
        </div>
      )}
    </AiModal>
  );
};

export const WordAskAiModal = ({
  open,
  onClose,
  word,
}: {
  open: boolean;
  onClose: () => void;
  word: string;
}) => {
  const { invoke, loading, error } = useCubeAI();
  const [text, setText] = useState("");

  useEffect(() => {
    if (!open || !word) return;
    setText("");
    invoke<{ text: string }>("english", "ask", { word }).then((r) => {
      if (r?.text) setText(r.text);
    });
  }, [open, word, invoke]);

  return (
    <AiModal open={open} onClose={onClose} title={`Слово: ${word}`} loading={loading} error={error}>
      <div className="flex flex-col items-center gap-1 pb-2">
        <div className="w-14 h-14 rounded-2xl bg-primary/15 flex items-center justify-center text-3xl shadow-inner">
          🦉
        </div>
        <span className="text-[10px] font-bold text-green-500">Cube English AI</span>
      </div>
      <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">{text}</p>
    </AiModal>
  );
};
