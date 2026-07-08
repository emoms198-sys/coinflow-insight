import { motion } from "framer-motion";
import { Trophy, BookOpen, Target, CreditCard, Flame, ArrowLeft, Lock } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Achievement {
  id: string;
  icon: string;
  title: string;
  description: string;
  unlocked: boolean;
  category: "english" | "habits" | "finance";
}

interface AchievementsProps {
  onClose: () => void;
}

const Achievements = ({ onClose }: AchievementsProps) => {
  const { learnedWords, passedExams, habits, debts, goals, t } = useFinance();

  const totalCompletions = habits.reduce((sum, h) => sum + h.completedDates.length, 0);
  const paidDebts = debts.filter(d => d.paidAmount >= d.totalAmount);
  const completedGoals = goals.filter(g => g.savedAmount >= g.targetAmount);

  const [engStats, setEngStats] = useState<{ streak: number; done: number; level: string | null; words: number }>({
    streak: 0, done: 0, level: null, words: 0,
  });
  useEffect(() => {
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id;
      if (!uid) return;
      const { data } = await supabase
        .from("english_daily_lessons")
        .select("day_number,level,words,completed,completed_at")
        .eq("user_id", uid)
        .order("day_number");
      if (!data?.length) return;
      const doneRows = data.filter((l: any) => l.completed && l.completed_at);
      const done = doneRows.length;
      const wordsTotal = doneRows.reduce((s: number, l: any) => s + (Array.isArray(l.words) ? l.words.length : 0), 0);
      // Streak: consecutive days ending today
      const dates = new Set(doneRows.map((l: any) => l.completed_at.slice(0, 10)));
      let streak = 0;
      const d = new Date();
      while (dates.has(d.toISOString().slice(0, 10))) { streak++; d.setDate(d.getDate() - 1); }
      setEngStats({ streak, done, level: data[0]?.level ?? null, words: wordsTotal });
    })();
  }, []);


  // Count words per level learned
  const wordsPerLevel = [100, 100, 100, 100, 100, 100];
  const levelExamKeys = Array.from({ length: 6 }, (_, i) => {
    const blocksPerLevel = 10;
    return Array.from({ length: blocksPerLevel }, (_, b) => `level${i + 1}_block${b}`);
  });

  const isLevelComplete = (level: number) => {
    return levelExamKeys[level - 1].every(key => passedExams.includes(key));
  };

  const levelEmojis = ["🏆", "⭐", "💎", "👑", "🔥", "🚀"];
  const levelColors = [
    "from-yellow-500/20 to-amber-500/20 border-yellow-500/30",
    "from-blue-500/20 to-cyan-500/20 border-blue-500/30",
    "from-purple-500/20 to-pink-500/20 border-purple-500/30",
    "from-amber-500/20 to-orange-500/20 border-amber-500/30",
    "from-red-500/20 to-rose-500/20 border-red-500/30",
    "from-emerald-500/20 to-teal-500/20 border-emerald-500/30",
  ];

  const achievements: Achievement[] = [
    // English levels
    ...Array.from({ length: 6 }, (_, i) => ({
      id: `english_level_${i + 1}`,
      icon: levelEmojis[i],
      title: t(`Уровень ${i + 1} пройден`, `Level ${i + 1} Complete`),
      description: t(
        `Изучены все слова ${i + 1} уровня английского`,
        `All words of English level ${i + 1} learned`
      ),
      unlocked: isLevelComplete(i + 1),
      category: "english" as const,
    })),
    // Habit milestones
    {
      id: "habits_10",
      icon: "🎯",
      title: t("Начинающий", "Beginner"),
      description: t("10 выполненных привычек", "10 completed habits"),
      unlocked: totalCompletions >= 10,
      category: "habits",
    },
    {
      id: "habits_30",
      icon: "💪",
      title: t("Упорный", "Persistent"),
      description: t("30 выполненных привычек", "30 completed habits"),
      unlocked: totalCompletions >= 30,
      category: "habits",
    },
    {
      id: "habits_100",
      icon: "🏅",
      title: t("Мастер привычек", "Habit Master"),
      description: t("100 выполненных привычек", "100 completed habits"),
      unlocked: totalCompletions >= 100,
      category: "habits",
    },
    {
      id: "habits_365",
      icon: "👑",
      title: t("Легенда", "Legend"),
      description: t("365 выполненных привычек", "365 completed habits"),
      unlocked: totalCompletions >= 365,
      category: "habits",
    },
    // Finance
    {
      id: "debt_first",
      icon: "💸",
      title: t("Первый долг погашен", "First Debt Paid"),
      description: t("Полностью погасил первый долг", "Fully paid off first debt"),
      unlocked: paidDebts.length >= 1,
      category: "finance",
    },
    {
      id: "debt_all",
      icon: "🎉",
      title: t("Свободен от долгов", "Debt Free"),
      description: t("Все долги погашены", "All debts paid off"),
      unlocked: debts.length > 0 && paidDebts.length === debts.length,
      category: "finance",
    },
    {
      id: "goal_first",
      icon: "🌟",
      title: t("Первая цель достигнута", "First Goal Reached"),
      description: t("Накопил на первую цель", "Saved for first goal"),
      unlocked: completedGoals.length >= 1,
      category: "finance",
    },
    {
      id: "goal_three",
      icon: "🏆",
      title: t("Целеустремлённый", "Goal Getter"),
      description: t("3 цели достигнуты", "3 goals reached"),
      unlocked: completedGoals.length >= 3,
      category: "finance",
    },
  ];

  const unlockedCount = achievements.filter(a => a.unlocked).length;

  const categoryLabel = (cat: string) => {
    if (cat === "english") return t("🇬🇧 Английский", "🇬🇧 English");
    if (cat === "habits") return t("✅ Привычки", "✅ Habits");
    return t("💰 Финансы", "💰 Finance");
  };

  const grouped = {
    english: achievements.filter(a => a.category === "english"),
    habits: achievements.filter(a => a.category === "habits"),
    finance: achievements.filter(a => a.category === "finance"),
  };

  return (
    <div className="px-5 pt-8 pb-28 max-w-md mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={onClose} className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </button>
        <div>
          <h1 className="text-xl font-bold text-foreground">{t("Достижения", "Achievements")}</h1>
          <p className="text-xs text-muted-foreground">
            {unlockedCount}/{achievements.length} {t("разблокировано", "unlocked")}
          </p>
        </div>
      </div>

      {/* Progress */}
      <div className="card-glass p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t("Общий прогресс", "Overall Progress")}
          </span>
          <span className="text-sm font-bold text-primary">
            {Math.round((unlockedCount / achievements.length) * 100)}%
          </span>
        </div>
        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${(unlockedCount / achievements.length) * 100}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="h-full bg-primary rounded-full"
          />
        </div>
      </div>

      {/* English stats */}
      {(engStats.level || engStats.done > 0) && (
        <div className="card-glass p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            {t("🇬🇧 Английский — статистика", "🇬🇧 English — stats")}
          </p>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-lg font-extrabold text-primary">{engStats.streak}</p>
              <p className="text-[9px] text-muted-foreground uppercase">{t("Серия", "Streak")}</p>
            </div>
            <div>
              <p className="text-lg font-extrabold text-foreground">{engStats.done}</p>
              <p className="text-[9px] text-muted-foreground uppercase">{t("Уроков", "Lessons")}</p>
            </div>
            <div>
              <p className="text-lg font-extrabold text-foreground">{engStats.words}</p>
              <p className="text-[9px] text-muted-foreground uppercase">{t("Слов", "Words")}</p>
            </div>
            <div>
              <p className="text-lg font-extrabold text-primary">{engStats.level ?? "—"}</p>
              <p className="text-[9px] text-muted-foreground uppercase">{t("Уровень", "Level")}</p>
            </div>
          </div>
        </div>
      )}


      {/* Categories */}
      {(["english", "habits", "finance"] as const).map(cat => (
        <div key={cat} className="space-y-3">
          <p className="text-sm font-semibold text-foreground">{categoryLabel(cat)}</p>
          <div className="grid grid-cols-2 gap-3">
            {grouped[cat].map((ach, i) => (
              <motion.div
                key={ach.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className={`relative p-4 rounded-2xl border transition-all ${
                  ach.unlocked
                    ? `bg-gradient-to-br ${levelColors[i % levelColors.length]} shadow-lg`
                    : "bg-secondary/50 border-border opacity-60"
                }`}
              >
                {!ach.unlocked && (
                  <div className="absolute top-2 right-2">
                    <Lock size={12} className="text-muted-foreground" />
                  </div>
                )}
                <div className="text-3xl mb-2">{ach.unlocked ? ach.icon : "🔒"}</div>
                <p className="text-xs font-bold text-foreground leading-tight">{ach.title}</p>
                <p className="text-[10px] text-muted-foreground mt-1 leading-tight">{ach.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default Achievements;
