import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, X, CheckCircle2, Circle, Clock, Zap, Tag, Bell, ChevronLeft, ChevronRight, Download, ChevronRight as ChevronRightIcon, Bot, AlertTriangle, Sparkles } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";
import { downloadCsv } from "@/lib/csvExport";
import DailyQuote from "@/components/DailyQuote";
import { HabitCoachModal } from "@/components/ai/HabitAiModals";
import { supabase } from "@/integrations/supabase/client";
import { openAiChat } from "@/lib/aiChatBridge";
import { ShareResultButton } from "@/components/chat/ShareResultButton";

const WEEKDAY_LABELS_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const WEEKDAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const HabitTracker = ({ onOpenEnglish }: { onOpenEnglish?: () => void }) => {
  const { habits, addHabit, removeHabit, toggleHabit, habitCategories, addHabitCategory, removeHabitCategory, t, language } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("08:00");
  const [duration, setDuration] = useState("30");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [scheduleType, setScheduleType] = useState<"once" | "daily" | "weekly" | "monthly">("daily");
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [monthDays, setMonthDays] = useState("");
  const [repeatCount, setRepeatCount] = useState("1");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryColor, setNewCategoryColor] = useState("#10b981");
  const [filterCat, setFilterCat] = useState<string>("all");
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [telegramNotifications, setTelegramNotifications] = useState(false);
  const [coachHabit, setCoachHabit] = useState<string | null>(null);
  const [daysSinceStart, setDaysSinceStart] = useState<number>(0);
  const [show14dCard, setShow14dCard] = useState(false);

  const weekdayLabels = language === "ru" ? WEEKDAY_LABELS_RU : WEEKDAY_LABELS_EN;

  // Read account creation date to unlock 14-day AI card
  useEffect(() => {
    (async () => {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id;
      if (!uid) return;
      const { data } = await supabase.from("user_settings").select("created_at").eq("user_id", uid).maybeSingle();
      if (data?.created_at) {
        const days = Math.floor((Date.now() - new Date(data.created_at).getTime()) / 86400_000);
        setDaysSinceStart(days);
      }
    })();
  }, []);

  const englishKeywords = ["английск", "english", "язык", "слов"];
  const isEnglishHabit = (title: string) => {
    const t = title.toLowerCase();
    return englishKeywords.some((k) => t.includes(k));
  };

  const handleHabitClick = (title: string) => {
    if (isEnglishHabit(title) && onOpenEnglish) {
      onOpenEnglish();
      return;
    }
    setCoachHabit(title);
  };


  // Navigate date
  const changeDate = (delta: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + delta);
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  const formatDisplayDate = (iso: string) => {
    const d = new Date(iso);
    const today = new Date().toISOString().split("T")[0];
    if (iso === today) return t("Сегодня", "Today");
    return d.toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short" });
  };

  // Schedule notifications
  const getMotivationalMessage = (title: string): string => {
    const messagesRu = [
      `💪 "${title}" — маленький шаг к большой цели! Ты справишься!`,
      `🔥 Время для "${title}"! Каждый день ты становишься лучше!`,
      `⭐ "${title}" ждёт тебя! Дисциплина — ключ к успеху!`,
      `🚀 Пора заняться "${title}"! Не откладывай — действуй!`,
      `🏆 "${title}" — твоя привычка, твоя сила! Начни прямо сейчас!`,
      `💎 Каждое выполнение "${title}" приближает тебя к мечте!`,
      `🌟 "${title}" — инвестиция в лучшую версию себя!`,
      `🎯 Фокус на "${title}"! Результат не заставит себя ждать!`,
    ];
    const messagesEn = [
      `💪 "${title}" — a small step toward a big goal! You got this!`,
      `🔥 Time for "${title}"! Every day you're getting better!`,
      `⭐ "${title}" awaits! Discipline is the key to success!`,
      `🚀 Time to do "${title}"! Don't delay — take action!`,
      `🏆 "${title}" — your habit, your strength! Start now!`,
      `💎 Every "${title}" brings you closer to your dream!`,
      `🌟 "${title}" — an investment in a better you!`,
      `🎯 Focus on "${title}"! Results will follow!`,
    ];
    const msgs = language === "ru" ? messagesRu : messagesEn;
    return msgs[Math.floor(Math.random() * msgs.length)];
  };

  useEffect(() => {
    if (!("Notification" in window)) return;
    const timeoutIds: ReturnType<typeof setTimeout>[] = [];
    const requestAndSchedule = async () => {
      if (Notification.permission === "default") await Notification.requestPermission();
      if (Notification.permission !== "granted") return;
      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];
      habits.forEach((habit) => {
        if (habit.completedDates.includes(todayStr) || !habit.time || !habit.notificationEnabled) return;
        const [hours, minutes] = habit.time.split(":").map(Number);
        const notifTime = new Date();
        notifTime.setHours(hours, minutes, 0, 0);
        const delay = notifTime.getTime() - now.getTime();
        if (delay > 0 && delay < 24 * 60 * 60 * 1000) {
          const id = setTimeout(() => {
            new Notification(
              language === "ru" ? `⏰ Время для: ${habit.title}` : `⏰ Time for: ${habit.title}`,
              { body: getMotivationalMessage(habit.title) }
            );
          }, delay);
          timeoutIds.push(id);
        }
      });
    };
    requestAndSchedule();
    return () => timeoutIds.forEach(clearTimeout);
  }, [habits, language]);

  const handleAdd = () => {
    if (!title.trim()) return;
    addHabit({ title: title.trim(), time, durationMinutes: Number(duration) || 30, categoryId: selectedCategoryId, weekdays, repeatCount: Number(repeatCount) || 1, scheduleType, monthDays: monthDays ? monthDays.split(",").map(Number).filter(Boolean) : [], notificationEnabled, telegramNotifications });
    setTitle(""); setTime("08:00"); setDuration("30"); setRepeatCount("1"); setNotificationEnabled(true); setTelegramNotifications(false); setShowAdd(false);
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return;
    addHabitCategory(newCategoryName.trim(), newCategoryColor);
    setNewCategoryName(""); setNewCategoryColor("#10b981"); setShowAddCategory(false);
  };

  const toggleWeekday = (d: number) => setWeekdays((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]);

  const handleToggle = (id: string) => {
    const message = toggleHabit(id);
    if (message) toast.success(message);
  };

  // Filter habits visible on the selected date according to schedule
  const isHabitVisibleOnDate = (habit: typeof habits[number], iso: string): boolean => {
    const d = new Date(iso + "T00:00:00");
    switch (habit.scheduleType) {
      case "once": {
        const showDate = habit.showDate;
        if (!showDate) return false;
        // Show only on the exact day, and only if not yet completed
        if (iso !== showDate) return false;
        if (habit.completedDates.includes(iso)) return false;
        return true;
      }
      case "weekly":
        return Array.isArray(habit.weekdays) && habit.weekdays.length > 0 && habit.weekdays.includes(d.getDay());
      case "monthly":
        return Array.isArray(habit.monthDays) && habit.monthDays.length > 0 && habit.monthDays.includes(d.getDate());
      case "daily":
      default:
        return true;
    }
  };

  const visibleHabits = habits.filter((h) => isHabitVisibleOnDate(h, selectedDate));
  const completedOnDate = visibleHabits.filter((h) => h.completedDates.includes(selectedDate)).length;
  const totalHabits = visibleHabits.length;
  const filteredHabits = filterCat === "all" ? visibleHabits : visibleHabits.filter((h) => h.categoryId === filterCat);

  // Chart data - per category with user-chosen colors
  const chartData = useMemo(() => {
    if (totalHabits === 0) return [];
    const completedHabits = habits.filter((h) => h.completedDates.includes(selectedDate));
    const categoryMap = new Map<string, { name: string; value: number; fill: string }>();
    
    completedHabits.forEach((h) => {
      const cat = habitCategories.find((c) => c.id === h.categoryId);
      const key = cat?.id || "none";
      const name = cat?.name || t("Без категории", "No category");
      const color = cat?.color || "hsl(160, 84%, 39%)";
      if (categoryMap.has(key)) {
        categoryMap.get(key)!.value += 1;
      } else {
        categoryMap.set(key, { name, value: 1, fill: color });
      }
    });
    
    const result = [...categoryMap.values()];
    const notDone = totalHabits - completedOnDate;
    if (notDone > 0) {
      result.push({ name: t("Осталось", "Remaining"), value: notDone, fill: "hsl(220, 12%, 20%)" });
    }
    return result;
  }, [completedOnDate, totalHabits, habits, habitCategories, selectedDate, t]);

  // Weekly stats
  const weeklyStats = useMemo(() => {
    const days: { date: string; done: number; total: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const done = habits.filter((h) => h.completedDates.includes(dateStr)).length;
      days.push({ date: dateStr, done, total: totalHabits });
    }
    return days;
  }, [habits, totalHabits]);

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t("Трекер привычек", "Habit Tracker")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {completedOnDate}/{totalHabits} {t("выполнено", "completed")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              const headers = [t("Название", "Name"), t("Категория", "Category"), t("Дата выполнения", "Completed Date"), t("Статус", "Status")];
              const rows: (string | number | boolean)[][] = [];
              habits.forEach((h) => {
                const cat = habitCategories.find((c) => c.id === h.categoryId);
                if (h.completedDates.length > 0) {
                  h.completedDates.forEach((d) => rows.push([h.title, cat?.name || "", d, t("Выполнено", "Done")]));
                } else {
                  rows.push([h.title, cat?.name || "", "", t("Не выполнено", "Not done")]);
                }
              });
              downloadCsv("habits.csv", headers, rows);
            }}
            className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-colors"
            title={t("Экспорт в CSV", "Export CSV")}
          >
            <Download size={16} />
          </button>
          <button
            onClick={() => openAiChat("Проанализируй мои привычки и дай рекомендации")}
            className="p-2 rounded-xl bg-primary/15 text-primary hover:bg-primary/25 transition-colors"
            title="AI Coach"
          >
            <Bot size={18} />
          </button>
        </div>
      </div>

      {/* English module entry */}
      {onOpenEnglish && (
        <button
          onClick={onOpenEnglish}
          className="w-full card-glass p-4 flex items-center justify-between hover:bg-secondary/40 transition-colors"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/15 flex items-center justify-center text-xl">🇬🇧</div>
            <div className="text-left">
              <p className="text-sm font-bold text-foreground">{t("Английский", "English")}</p>
              <p className="text-xs text-muted-foreground">{t("Слова, грамматика, озвучка", "Words, grammar, audio")}</p>
            </div>
          </div>
          <ChevronRightIcon size={18} className="text-muted-foreground" />
        </button>
      )}

      {daysSinceStart >= 14 && (
        <button
          onClick={() => openAiChat("Проанализируй мои привычки и дай рекомендации")}
          className="w-full card-glass p-4 flex items-center gap-3 border border-primary/30 bg-primary/5 text-left"
        >
          <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center"><Bot size={20} className="text-primary" /></div>
          <div className="flex-1">
            <p className="text-sm font-bold text-foreground">Cube AI изучил тебя</p>
            <p className="text-[11px] text-muted-foreground">Персональный анализ за {daysSinceStart} дней — открыть</p>
          </div>
          <ChevronRightIcon size={16} className="text-primary" />
        </button>
      )}

      {habits.length >= 7 && (
        <div className="card-glass p-3 border border-warning/40 bg-warning/5 flex items-start gap-2">
          <AlertTriangle size={16} className="text-warning shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-xs font-bold text-foreground">Слишком много привычек ({habits.length})</p>
            <p className="text-[11px] text-muted-foreground mb-1.5">Риск бросить ~{Math.min(90, 40 + (habits.length - 6) * 10)}%. Оставь 5-6 главных.</p>
            <button onClick={() => openAiChat("Проанализируй мои привычки и дай рекомендации")} className="text-[11px] font-semibold text-primary">Оптимизировать →</button>
          </div>
        </div>
      )}

      {/* Daily Quote */}
      <DailyQuote />

      {/* Date picker */}
      <div className="flex items-center justify-between card-glass p-3">
        <button onClick={() => changeDate(-1)} className="p-1.5 rounded-lg bg-secondary text-muted-foreground"><ChevronLeft size={16} /></button>
        <p className="text-sm font-semibold text-foreground">{formatDisplayDate(selectedDate)}</p>
        <button onClick={() => changeDate(1)} className="p-1.5 rounded-lg bg-secondary text-muted-foreground"><ChevronRight size={16} /></button>
      </div>

      {/* Completion chart */}
      {totalHabits > 0 && (
        <div className="card-glass p-4">
          <p className="text-xs text-muted-foreground font-semibold uppercase tracking-wider mb-3">{t("Прогресс", "Progress")}</p>
          <div className="flex items-center gap-4">
            <div className="w-24 h-24">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} cx="50%" cy="50%" innerRadius={28} outerRadius={40} dataKey="value" stroke="none">
                    {chartData.map((e, i) => <Cell key={i} fill={e.fill} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex-1 space-y-1.5">
              <p className="text-2xl font-bold text-foreground">{totalHabits > 0 ? Math.round((completedOnDate / totalHabits) * 100) : 0}%</p>
              {chartData.map((e) => (
                <div key={e.name} className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: e.fill }} />
                  <span className="text-[10px] text-muted-foreground">{e.name}: {e.value}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Weekly bar chart */}
          <div className="flex items-end gap-1 mt-4 h-12">
            {weeklyStats.map((day) => {
              const pct = day.total > 0 ? (day.done / day.total) * 100 : 0;
              const isSelected = day.date === selectedDate;
              return (
                <button key={day.date} onClick={() => setSelectedDate(day.date)} className="flex-1 flex flex-col items-center gap-0.5">
                  <div className="w-full rounded-t" style={{ height: `${Math.max(4, pct * 0.4)}px`, backgroundColor: isSelected ? "hsl(160, 84%, 39%)" : "hsl(220, 12%, 25%)" }} />
                  <span className={`text-[8px] ${isSelected ? "text-foreground font-bold" : "text-muted-foreground"}`}>
                    {new Date(day.date).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { weekday: "short" }).slice(0, 2)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Category filter */}
      {habitCategories.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          <button onClick={() => setFilterCat("all")}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors ${filterCat === "all" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
            {t("Все", "All")}
          </button>
          {habitCategories.map((cat) => (
            <button key={cat.id} onClick={() => setFilterCat(cat.id)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors flex items-center gap-1 ${filterCat === cat.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
              <Tag size={8} /> {cat.name}
            </button>
          ))}
        </div>
      )}

      {/* Habit list */}
      {filteredHabits.map((habit) => {
        const isDone = habit.completedDates.includes(selectedDate);
        const cat = habitCategories.find((c) => c.id === habit.categoryId);
        return (
          <motion.div key={habit.id} layout className={`card-glass p-3 flex items-center gap-3 ${isDone ? "opacity-70" : ""}`}>
            <button onClick={() => handleToggle(habit.id)} className="shrink-0">
              {isDone ? <CheckCircle2 size={22} className="text-income" /> : <Circle size={22} className="text-muted-foreground" />}
            </button>
            <button onClick={() => handleHabitClick(habit.title)} className="flex-1 min-w-0 text-left">
              <p className={`text-sm font-semibold flex items-center gap-1 ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>
                {habit.title}
                <Sparkles size={10} className="text-primary/70" />
              </p>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
                <span className="flex items-center gap-0.5"><Clock size={10} /> {habit.time} · {habit.durationMinutes} {t("мин", "min")}</span>
                {habit.repeatCount > 1 && <span>×{habit.repeatCount}</span>}
                {cat && <span className="bg-secondary px-1.5 py-0.5 rounded">{cat.name}</span>}
                {habit.notificationEnabled && <Bell size={8} className="text-primary" />}
                {!habit.notificationEnabled && <Bell size={8} className="text-muted-foreground/40" />}
                {habit.telegramNotifications && <span className="text-primary text-[10px]">✈️</span>}
              </div>
            </button>
            <ShareResultButton draft={{ resultType: "habit", title: `${t("Привычка", "Habit")}: ${habit.title}`, data: { [t("Выполнено в выбранный день", "Done on selected day")]: isDone ? t("Да", "Yes") : t("Нет", "No"), [t("Всего отметок", "Total check-ins")]: habit.completedDates.length }, sourcePath: "/", resultDate: selectedDate }} />
            <button onClick={() => removeHabit(habit.id)} className="text-muted-foreground hover:text-expense shrink-0"><Trash2 size={14} /></button>
          </motion.div>
        );
      })}

      {/* Add habit form */}
      <AnimatePresence>
        {showAdd ? (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="card-glass p-4 space-y-3">
            <div className="flex justify-between items-center">
              <p className="text-sm font-semibold text-foreground">{t("Новая привычка", "New Habit")}</p>
              <button onClick={() => setShowAdd(false)} className="text-muted-foreground"><X size={16} /></button>
            </div>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("Название привычки", "Habit name")}
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
            <div className="flex gap-2">
              <div className="flex-1">
                <label className="text-[10px] text-muted-foreground mb-1 block">{t("Время", "Time")}</label>
                <input value={time} onChange={(e) => setTime(e.target.value)} type="time"
                  className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div className="flex-1">
                <label className="text-[10px] text-muted-foreground mb-1 block">{t("Минуты", "Minutes")}</label>
                <input value={duration} onChange={(e) => setDuration(e.target.value)} type="number"
                  className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary" />
              </div>
              <div className="flex-1">
                <label className="text-[10px] text-muted-foreground mb-1 block">{t("Повторы", "Repeats")}</label>
                <input value={repeatCount} onChange={(e) => setRepeatCount(e.target.value)} type="number" min="1"
                  className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary" />
              </div>
            </div>
            <div>
              <label className="text-[10px] text-muted-foreground mb-1 block">{t("График", "Schedule")}</label>
              <div className="flex gap-1.5 flex-wrap">
                {(["once", "daily", "weekly", "monthly"] as const).map((s) => (
                  <button key={s} onClick={() => setScheduleType(s)}
                    className={`flex-1 min-w-[70px] py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${scheduleType === s ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    {s === "once" ? t("Единажды", "Once") : s === "daily" ? t("Ежедневно", "Daily") : s === "weekly" ? t("Еженедельно", "Weekly") : t("Ежемесячно", "Monthly")}
                  </button>
                ))}
              </div>
            </div>
            {scheduleType === "weekly" && (
              <div className="flex gap-1">
                {weekdayLabels.map((label, i) => (
                  <button key={i} onClick={() => toggleWeekday(i)}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${weekdays.includes(i) ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            {scheduleType === "monthly" && (
              <input value={monthDays} onChange={(e) => setMonthDays(e.target.value)} placeholder={t("Дни месяца (1,15,28)", "Month days (1,15,28)")}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
            )}
            <div>
              <label className="text-[10px] text-muted-foreground mb-1 block">{t("Категория", "Category")}</label>
              <div className="flex gap-1.5 flex-wrap">
                <button onClick={() => setSelectedCategoryId("")}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors ${!selectedCategoryId ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                  {t("Без категории", "No category")}
                </button>
                {habitCategories.map((cat) => (
                  <button key={cat.id} onClick={() => setSelectedCategoryId(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-colors ${selectedCategoryId === cat.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    {cat.name}
                  </button>
                ))}
                <button onClick={() => setShowAddCategory(true)} className="px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-secondary text-primary">
                  + {t("Новая", "New")}
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-muted-foreground flex items-center gap-1.5"><Bell size={10} /> {t("Напоминать в браузере", "Browser reminder")}</label>
              <button onClick={() => setNotificationEnabled(!notificationEnabled)}
                className={`w-10 h-5 rounded-full transition-colors relative ${notificationEnabled ? "bg-primary" : "bg-secondary"}`}>
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${notificationEnabled ? "translate-x-5" : "translate-x-0.5"}`} />
              </button>
            </div>
            <div className="flex items-center justify-between">
              <label className="text-[10px] text-muted-foreground flex items-center gap-1.5">✈️ {t("Telegram уведомления", "Telegram notifications")}</label>
              <button onClick={() => setTelegramNotifications(!telegramNotifications)}
                className={`w-10 h-5 rounded-full transition-colors relative ${telegramNotifications ? "bg-primary" : "bg-secondary"}`}>
                <div className={`w-4 h-4 rounded-full bg-white absolute top-0.5 transition-transform ${telegramNotifications ? "translate-x-5" : "translate-x-0.5"}`} />
              </button>
            </div>
            {showAddCategory && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} placeholder={t("Название категории", "Category name")}
                    className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                  <button onClick={handleAddCategory} className="px-3 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">{t("Ок", "Ok")}</button>
                </div>
                <div>
                  <label className="text-[10px] text-muted-foreground mb-1 block">{t("Цвет категории", "Category color")}</label>
                  <div className="flex gap-1.5 flex-wrap">
                    {["#10b981","#3b82f6","#8b5cf6","#f59e0b","#ef4444","#ec4899","#14b8a6","#f97316","#6366f1","#84cc16","#06b6d4","#e11d48"].map((c) => (
                      <button key={c} onClick={() => setNewCategoryColor(c)}
                        className={`w-7 h-7 rounded-full border-2 transition-all ${newCategoryColor === c ? "border-foreground scale-110" : "border-transparent"}`}
                        style={{ backgroundColor: c }} />
                    ))}
                  </div>
                </div>
              </div>
            )}
            <button onClick={handleAdd} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">{t("Добавить", "Add")}</button>
          </motion.div>
        ) : (
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)}
            className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs">
            <Plus size={16} /> {t("Добавить привычку", "Add Habit")}
          </motion.button>
        )}
      </AnimatePresence>

      {habitCategories.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {habitCategories.map((cat) => (
            <div key={cat.id} className="flex items-center gap-1 bg-secondary px-2 py-1 rounded-lg text-[10px] text-muted-foreground">
              {cat.color && <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: cat.color }} />}
              {cat.name}
              <button onClick={() => removeHabitCategory(cat.id)} className="hover:text-expense"><X size={10} /></button>
            </div>
          ))}
        </div>
      )}

      <HabitCoachModal open={!!coachHabit} onClose={() => setCoachHabit(null)} habitName={coachHabit || ""} />
    </div>
  );
};

export default HabitTracker;
