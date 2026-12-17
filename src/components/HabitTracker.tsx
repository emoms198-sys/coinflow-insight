import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, X, Check, Clock, Bell, Download, Bot, AlertTriangle, Send } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";
import { downloadCsv } from "@/lib/csvExport";
import { HabitDashboard } from "@/components/habits/HabitDashboard";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { dayProgress, isHabitScheduledOn, markStreaks, recentDays } from "@/lib/habits/day";
import { addDays } from "@/lib/progress/period";
import { HabitCoachModal } from "@/components/ai/HabitAiModals";
import { openAiChat } from "@/lib/aiChatBridge";
import { ShareResultButton } from "@/components/chat/ShareResultButton";

const WEEKDAY_LABELS_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const WEEKDAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const todayKey = () => new Date().toISOString().split("T")[0];

const HabitTracker = () => {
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
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [telegramNotifications, setTelegramNotifications] = useState(false);
  const [coachHabit, setCoachHabit] = useState<string | null>(null);

  const weekdayLabels = language === "ru" ? WEEKDAY_LABELS_RU : WEEKDAY_LABELS_EN;

  const today = todayKey();
  const isToday = selectedDate === today;
  const changeDate = (delta: number) => setSelectedDate((prev) => addDays(prev, delta));

  const formatDisplayDate = (iso: string) => {
    if (iso === today) return t("Сегодня", "Today");
    return new Date(`${iso}T00:00:00Z`).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", timeZone: "UTC" });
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

  // A one-time habit leaves the list once it is done; the dashboard still counts it.
  const visibleHabits = habits.filter((h) => isHabitScheduledOn(h, selectedDate) && !(h.scheduleType === "once" && h.completedDates.includes(selectedDate)));
  const filteredHabits = filterCat === "all" ? visibleHabits : visibleHabits.filter((h) => h.categoryId === filterCat);

  // Dashboard numbers follow the habits list, so a mark updates them at once.
  const day = useMemo(() => dayProgress(habits, selectedDate), [habits, selectedDate]);
  const week = useMemo(() => recentDays(habits, today), [habits, today]);
  const streak = useMemo(() => markStreaks(habits, today), [habits, today]);
  const lastSeven = week.map((d) => d.date);

  const exportCsv = () => {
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
  };

  const chip = (active: boolean) => `shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`;

  return (
    <div className="mx-auto flex h-full max-w-md flex-col" data-testid="habit-screen">
      <header className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <h1 className="min-w-0 truncate text-lg font-bold tracking-tight text-foreground">{t("Трекер привычек", "Habit Tracker")}</h1>
        <div className="flex shrink-0 items-center gap-1.5">
          <button type="button" onClick={exportCsv} aria-label={t("Экспорт в CSV", "Export CSV")} title={t("Экспорт в CSV", "Export CSV")}
            className="grid h-9 w-9 place-items-center rounded-full bg-secondary text-muted-foreground transition-colors hover:text-primary">
            <Download size={16} />
          </button>
          <button type="button" onClick={() => openAiChat("Проанализируй мои привычки и дай рекомендации")} aria-label={t("Разбор привычек от AI", "AI habit review")} title={t("Разбор привычек от AI", "AI habit review")}
            className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-primary transition-colors hover:bg-primary/25">
            <Bot size={17} />
          </button>
          <button type="button" onClick={() => setShowAdd(true)} aria-label={t("Добавить привычку", "Add Habit")} title={t("Добавить привычку", "Add Habit")}
            className="grid h-9 w-9 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg">
            <Plus size={18} />
          </button>
        </div>
      </header>

      <div className="shrink-0 px-4">
        <HabitDashboard day={day} week={week} streak={streak} dateLabel={formatDisplayDate(selectedDate)} onShiftDate={changeDate} onSelectDate={setSelectedDate} />
      </div>

      {habitCategories.length > 0 && (
        <div className="flex shrink-0 gap-1.5 overflow-x-auto px-4 pt-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" data-testid="habit-filter">
          <button type="button" onClick={() => setFilterCat("all")} className={chip(filterCat === "all")}>{t("Все", "All")}</button>
          {habitCategories.map((cat) => (
            <button key={cat.id} type="button" onClick={() => setFilterCat(cat.id)} className={`${chip(filterCat === cat.id)} flex items-center gap-1.5`}>
              <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: cat.color || "currentColor" }} />{cat.name}
            </button>
          ))}
        </div>
      )}

      {/* The only part of the screen that scrolls */}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 pb-4 pt-2.5" data-testid="habit-list">
        {habits.length >= 7 && (
          <div className="flex items-start gap-2 rounded-2xl border border-warning/40 bg-warning/5 p-3">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-warning" />
            <div className="flex-1">
              <p className="text-xs font-semibold text-foreground">{t(`Слишком много привычек (${habits.length})`, `Too many habits (${habits.length})`)}</p>
              <p className="mb-1.5 text-[11px] text-muted-foreground">{t("Чем больше привычек одновременно, тем сложнее удержать все. Оставьте 5–6 главных.", "The more habits at once, the harder they are to keep. Keep the 5–6 that matter most.")}</p>
              <button type="button" onClick={() => openAiChat("Проанализируй мои привычки и дай рекомендации")} className="text-[11px] font-semibold text-primary">{t("Разобрать с AI", "Review with AI")} →</button>
            </div>
          </div>
        )}

        {!isToday && visibleHabits.length > 0 && (
          <p className="px-1 text-[11px] text-muted-foreground">{t("Просмотр другого дня. Отмечать выполнение можно только за сегодня.", "Viewing another day. Habits can be checked off for today only.")}</p>
        )}

        {filteredHabits.map((habit) => {
          const isDone = habit.completedDates.includes(selectedDate);
          const cat = habitCategories.find((c) => c.id === habit.categoryId);
          return (
            <motion.div key={habit.id} layout data-testid="habit-card" data-done={isDone}
              className={`card-glass relative flex items-center gap-3 overflow-hidden py-2.5 pl-4 pr-2 transition-colors ${isDone ? "border-primary/30 bg-primary/5" : ""}`}>
              <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full" style={{ backgroundColor: cat?.color || "hsl(var(--primary) / 0.45)" }} />
              <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={() => handleToggle(habit.id)} disabled={!isToday}
                aria-pressed={isDone} aria-label={`${isDone ? t("Снять отметку", "Uncheck") : t("Отметить выполнение", "Mark done")}: ${habit.title}`}
                className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition-colors disabled:opacity-60 ${isDone ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40 text-transparent"}`}>
                <AnimatePresence initial={false}>
                  {isDone && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
                      <Check size={15} strokeWidth={3} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </motion.button>
              <button type="button" onClick={() => setCoachHabit(habit.title)} className="min-w-0 flex-1 text-left">
                <p className={`truncate text-sm font-semibold ${isDone ? "text-muted-foreground line-through decoration-muted-foreground/40" : "text-foreground"}`}>{habit.title}</p>
                <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="flex min-w-0 items-center gap-1.5 truncate">
                    <Clock size={11} className="shrink-0" />
                    <span className="truncate">{(habit.time || "").slice(0, 5)} · {habit.durationMinutes} {t("мин", "min")}{habit.repeatCount > 1 ? ` · ×${habit.repeatCount}` : ""}{cat ? ` · ${cat.name}` : ""}</span>
                    {habit.notificationEnabled && <Bell size={10} className="shrink-0 text-primary" />}
                    {habit.telegramNotifications && <Send size={10} className="shrink-0 text-primary" />}
                  </span>
                  <span className="ml-auto flex shrink-0 gap-[3px]" aria-hidden="true" title={t("Последние 7 дней", "Last 7 days")}>
                    {lastSeven.map((d) => (
                      <span key={d} className={`h-1.5 w-1.5 rounded-full ${habit.completedDates.includes(d) ? "bg-primary" : "bg-muted-foreground/25"}`} />
                    ))}
                  </span>
                </div>
              </button>
              <ShareResultButton className="h-8 w-8 shrink-0 text-muted-foreground" draft={{ resultType: "habit", title: `${t("Привычка", "Habit")}: ${habit.title}`, data: { [t("Выполнено в выбранный день", "Done on selected day")]: isDone ? t("Да", "Yes") : t("Нет", "No"), [t("Всего отметок", "Total check-ins")]: habit.completedDates.length }, sourcePath: "/", resultDate: selectedDate }} />
              <button type="button" onClick={() => removeHabit(habit.id)} aria-label={`${t("Удалить привычку", "Delete habit")}: ${habit.title}`} className="grid h-8 w-8 shrink-0 place-items-center text-muted-foreground hover:text-expense"><Trash2 size={14} /></button>
            </motion.div>
          );
        })}

        {filteredHabits.length === 0 && (
          <p className="py-6 text-center text-sm text-muted-foreground" data-testid="habit-empty">
            {habits.length === 0 ? t("Привычек пока нет. Добавьте первую.", "No habits yet. Add your first one.") : t("На этот день привычек нет.", "No habits planned for this day.")}
          </p>
        )}

        <motion.button type="button" whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border p-3 text-xs font-semibold text-primary">
          <Plus size={16} /> {t("Добавить привычку", "Add Habit")}
        </motion.button>

        {habitCategories.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1" data-testid="habit-categories">
            {habitCategories.map((cat) => (
              <div key={cat.id} className="flex items-center gap-1 rounded-lg bg-secondary px-2 py-1 text-[10px] text-muted-foreground">
                {cat.color && <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat.color }} />}
                {cat.name}
                <button type="button" onClick={() => removeHabitCategory(cat.id)} aria-label={`${t("Удалить категорию", "Delete category")}: ${cat.name}`} className="hover:text-expense"><X size={10} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl">
          <DialogHeader>
            <DialogTitle>{t("Новая привычка", "New Habit")}</DialogTitle>
            <DialogDescription className="sr-only">{t("Название, время, график и напоминания", "Name, time, schedule and reminders")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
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
            <div className={`w-4 h-4 rounded-full bg-primary-foreground absolute top-0.5 transition-transform ${notificationEnabled ? "translate-x-5" : "translate-x-0.5"}`} />
          </button>
        </div>
        <div className="flex items-center justify-between">
          <label className="text-[10px] text-muted-foreground flex items-center gap-1.5"><Send size={10} /> {t("Telegram уведомления", "Telegram notifications")}</label>
          <button onClick={() => setTelegramNotifications(!telegramNotifications)}
            className={`w-10 h-5 rounded-full transition-colors relative ${telegramNotifications ? "bg-primary" : "bg-secondary"}`}>
            <div className={`w-4 h-4 rounded-full bg-primary-foreground absolute top-0.5 transition-transform ${telegramNotifications ? "translate-x-5" : "translate-x-0.5"}`} />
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
          </div>
        </DialogContent>
      </Dialog>

      <HabitCoachModal open={!!coachHabit} onClose={() => setCoachHabit(null)} habitName={coachHabit || ""} />
    </div>
  );
};

export default HabitTracker;
