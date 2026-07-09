import { useEffect, useMemo, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, Lock, Loader2, Volume2, Sparkles, BookOpen, GraduationCap } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useCubeAI } from "@/hooks/useCubeAI";
import { toast } from "@/hooks/use-toast";

type Lesson = {
  id: string;
  day_number: number;
  level: string;
  lesson_type: string;
  title: string;
  topic: string | null;
  content: string | null;
  words: any;
  grammar: string | null;
  exercise: string | null;
  completed: boolean;
  completed_at: string | null;
};

const speak = (t: string) => {
  try {
    const u = new SpeechSynthesisUtterance(t);
    u.lang = "en-US";
    u.rate = 0.9;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {}
};

const typeIcon = (type: string) => {
  if (type === "grammar") return <GraduationCap size={16} />;
  if (type === "reading") return <BookOpen size={16} />;
  return <Sparkles size={16} />;
};

const EnglishDailyPlan = () => {
  const { invoke } = useCubeAI();
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const load = useCallback(async () => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return;
    const { data } = await supabase
      .from("english_daily_lessons")
      .select("*")
      .eq("user_id", uid)
      .order("day_number");
    setLessons((data as any) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    const onReady = () => setTimeout(load, 1500);
    window.addEventListener("english-plan-ready", onReady);
    return () => window.removeEventListener("english-plan-ready", onReady);
  }, [load]);

  const todayIndex = useMemo(() => lessons.findIndex((l) => !l.completed), [lessons]);
  const today = todayIndex >= 0 ? lessons[todayIndex] : null;
  const doneCount = lessons.filter((l) => l.completed).length;

  // Auto-generate content for today's lesson if empty
  useEffect(() => {
    if (!today || today.content || generating) return;
    setGenerating(true);
    invoke("english", "lesson_generate", {
      level: today.level,
      day_number: today.day_number,
      lesson_type: today.lesson_type,
      title: today.title,
      topic: today.topic,
    }).finally(() => {
      setGenerating(false);
      load();
    });
  }, [today, generating, invoke, load]);

  const completeLesson = async () => {
    if (!today) return;
    await supabase
      .from("english_daily_lessons")
      .update({ completed: true, completed_at: new Date().toISOString() })
      .eq("id", today.id);
    toast({ title: "🎉 Урок выполнен!", description: "Отличная работа, продолжай серию!" });
    load();
  };

  if (loading) return null;
  if (!lessons.length) return null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="card-glass p-4">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex flex-col items-center gap-0.5">
            <div className="w-12 h-12 rounded-2xl bg-primary/15 flex items-center justify-center text-2xl shadow-inner">
              🦉
            </div>
            <span className="text-[9px] font-bold text-green-500 leading-none">Cube English AI</span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Мой план обучения</p>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-bold">
                {lessons[0]?.level}
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <p className="text-2xl font-extrabold text-foreground">
                {today ? `День ${today.day_number}` : "Завершено 🎉"}
              </p>
              <p className="text-xs text-muted-foreground">из {lessons.length}</p>
            </div>
          </div>
        </div>
        <div className="mt-2 w-full h-1.5 bg-secondary rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${(doneCount / lessons.length) * 100}%` }}
          />
        </div>
        <p className="text-[10px] text-muted-foreground mt-1">
          Выполнено {doneCount}/{lessons.length} · {Math.round((doneCount / lessons.length) * 100)}%
        </p>
      </div>

      {/* Today's lesson */}
      {today && (
        <motion.div
          key={today.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl p-5 bg-gradient-to-br from-primary/15 to-primary/5 border border-primary/25 space-y-4"
        >
          <div className="flex items-center gap-2 text-xs text-primary font-semibold uppercase tracking-wider">
            {typeIcon(today.lesson_type)}
            <span>{today.lesson_type}</span>
          </div>
          <h3 className="text-lg font-bold text-foreground leading-tight">{today.title}</h3>
          {today.topic && <p className="text-xs text-muted-foreground">{today.topic}</p>}

          {generating || !today.content ? (
            <div className="flex items-center gap-2 py-4 text-muted-foreground">
              <Loader2 size={16} className="animate-spin text-primary" />
              <p className="text-xs">AI готовит урок…</p>
            </div>
          ) : (
            <>
              {today.content && (
                <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap">{today.content}</p>
              )}

              {Array.isArray(today.words) && today.words.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-foreground">Слова</p>
                  {today.words.map((w: any, i: number) => (
                    <div key={i} className="p-3 rounded-xl bg-background/60 border border-border/50">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-foreground">{w.en}</p>
                          {w.tr && <p className="text-[10px] text-muted-foreground">{w.tr}</p>}
                        </div>
                        <button
                          onClick={() => speak(w.en)}
                          className="p-2 rounded-lg bg-primary/10 text-primary"
                          aria-label="Play"
                        >
                          <Volume2 size={14} />
                        </button>
                      </div>
                      {w.ru && <p className="text-xs text-muted-foreground mt-1">— {w.ru}</p>}
                      {w.example && <p className="text-xs text-foreground/80 mt-1 italic">"{w.example}"</p>}
                    </div>
                  ))}
                </div>
              )}

              {today.grammar && (
                <div className="p-3 rounded-xl bg-background/60 border border-border/50">
                  <p className="text-xs font-bold text-foreground mb-1">Грамматика</p>
                  <p className="text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed">{today.grammar}</p>
                </div>
              )}

              {today.exercise && (
                <div className="p-3 rounded-xl bg-background/60 border border-border/50">
                  <p className="text-xs font-bold text-foreground mb-1">Упражнение</p>
                  <p className="text-xs text-foreground/90 whitespace-pre-wrap leading-relaxed">{today.exercise}</p>
                </div>
              )}

              <button
                onClick={completeLesson}
                className="w-full py-3 rounded-xl bg-green-500 hover:bg-green-600 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <CheckCircle2 size={18} />
                Урок выполнен — отметить
              </button>
            </>
          )}
        </motion.div>
      )}

      {/* Next 7 days */}
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Следующие уроки</p>
        <AnimatePresence>
          {lessons
            .slice(Math.max(0, todayIndex >= 0 ? todayIndex + 1 : lessons.length - 7), (todayIndex >= 0 ? todayIndex : lessons.length) + 7)
            .slice(0, 7)
            .map((l) => {
              const locked = !l.completed && l.day_number !== today?.day_number;
              return (
                <div
                  key={l.id}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    l.completed
                      ? "bg-green-500/10 border-green-500/25"
                      : locked
                      ? "bg-secondary/50 border-border opacity-70"
                      : "bg-primary/10 border-primary/25"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] text-muted-foreground">День {l.day_number} · {l.lesson_type}</p>
                    <p className="text-sm font-semibold text-foreground truncate">{l.title}</p>
                  </div>
                  <div className="shrink-0">
                    {l.completed ? (
                      <CheckCircle2 size={18} className="text-green-500" />
                    ) : locked ? (
                      <Lock size={16} className="text-muted-foreground" />
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
                        Сегодня
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default EnglishDailyPlan;
