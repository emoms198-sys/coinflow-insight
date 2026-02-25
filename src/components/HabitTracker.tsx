import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, X, CheckCircle2, Circle, Clock, Zap, Tag, Bell } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";

const WEEKDAY_LABELS_RU = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
const WEEKDAY_LABELS_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const HabitTracker = () => {
  const { habits, addHabit, removeHabit, toggleHabit, habitCategories, addHabitCategory, removeHabitCategory, t, language } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("08:00");
  const [duration, setDuration] = useState("30");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const [scheduleType, setScheduleType] = useState<"daily" | "weekly" | "monthly">("daily");
  const [weekdays, setWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [monthDays, setMonthDays] = useState("");
  const [repeatCount, setRepeatCount] = useState("1");
  const [newCategoryName, setNewCategoryName] = useState("");
  const [filterCat, setFilterCat] = useState<string>("all");

  const today = new Date().toISOString().split("T")[0];
  const weekdayLabels = language === "ru" ? WEEKDAY_LABELS_RU : WEEKDAY_LABELS_EN;

  // Schedule notifications for habits
  useEffect(() => {
    if (!("Notification" in window)) return;

    const requestAndSchedule = async () => {
      if (Notification.permission === "default") {
        await Notification.requestPermission();
      }
      if (Notification.permission !== "granted") return;

      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];

      habits.forEach((habit) => {
        if (habit.completedDates.includes(todayStr)) return;
        if (!habit.time) return;

        const [hours, minutes] = habit.time.split(":").map(Number);
        const notifTime = new Date();
        notifTime.setHours(hours, minutes, 0, 0);

        const delay = notifTime.getTime() - now.getTime();
        if (delay > 0 && delay < 24 * 60 * 60 * 1000) {
          const timer = setTimeout(() => {
            new Notification(language === "ru" ? `⏰ Время для: ${habit.title}` : `⏰ Time for: ${habit.title}`, {
              body: language === "ru" ? `${habit.durationMinutes} мин` : `${habit.durationMinutes} min`,
            });
          }, delay);
          return () => clearTimeout(timer);
        }
      });
    };

    requestAndSchedule();
  }, [habits, language]);

  const handleAdd = () => {
    if (!title.trim()) return;
    addHabit({
      title: title.trim(),
      time,
      durationMinutes: Number(duration) || 30,
      categoryId: selectedCategoryId,
      weekdays,
      repeatCount: Number(repeatCount) || 1,
      scheduleType,
      monthDays: monthDays ? monthDays.split(",").map(Number).filter(Boolean) : [],
    });
    setTitle("");
    setTime("08:00");
    setDuration("30");
    setRepeatCount("1");
    setShowAdd(false);
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return;
    addHabitCategory(newCategoryName.trim());
    setNewCategoryName("");
    setShowAddCategory(false);
  };

  const toggleWeekday = (d: number) => {
    setWeekdays((prev) => prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]);
  };

  const handleToggle = (id: string) => {
    const message = toggleHabit(id);
    if (message) toast.success(message);
  };

  const completedToday = habits.filter((h) => h.completedDates.includes(today)).length;
  const filteredHabits = filterCat === "all" ? habits : habits.filter((h) => h.categoryId === filterCat);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Zap size={14} className="text-warning" />
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t("Трекер привычек", "Habit Tracker")}
          </p>
        </div>
        {habits.length > 0 && (
          <p className="text-[10px] text-muted-foreground">
            {completedToday}/{habits.length} {t("сегодня", "today")}
          </p>
        )}
      </div>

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

      {filteredHabits.map((habit) => {
        const isDone = habit.completedDates.includes(today);
        const cat = habitCategories.find((c) => c.id === habit.categoryId);
        return (
          <motion.div key={habit.id} layout className={`card-glass p-3 flex items-center gap-3 ${isDone ? "opacity-70" : ""}`}>
            <button onClick={() => handleToggle(habit.id)} className="shrink-0">
              {isDone
                ? <CheckCircle2 size={22} className="text-income" />
                : <Circle size={22} className="text-muted-foreground" />
              }
            </button>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-semibold ${isDone ? "line-through text-muted-foreground" : "text-foreground"}`}>{habit.title}</p>
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
                <span className="flex items-center gap-0.5"><Clock size={10} /> {habit.time} · {habit.durationMinutes} {t("мин", "min")}</span>
                {habit.repeatCount > 1 && <span>×{habit.repeatCount}</span>}
                {cat && <span className="bg-secondary px-1.5 py-0.5 rounded">{cat.name}</span>}
                <Bell size={8} className="text-primary" />
              </div>
            </div>
            <button onClick={() => removeHabit(habit.id)} className="text-muted-foreground hover:text-expense shrink-0">
              <Trash2 size={14} />
            </button>
          </motion.div>
        );
      })}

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
              <div className="flex gap-1.5">
                {(["daily", "weekly", "monthly"] as const).map((s) => (
                  <button key={s} onClick={() => setScheduleType(s)}
                    className={`flex-1 py-1.5 rounded-lg text-[10px] font-semibold transition-colors ${scheduleType === s ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    {s === "daily" ? t("Ежедневно", "Daily") : s === "weekly" ? t("Еженедельно", "Weekly") : t("Ежемесячно", "Monthly")}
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

            {showAddCategory && (
              <div className="flex gap-2">
                <input value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder={t("Название категории", "Category name")}
                  className="flex-1 bg-secondary text-foreground text-sm rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary" />
                <button onClick={handleAddCategory} className="px-3 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">
                  {t("Ок", "Ok")}
                </button>
              </div>
            )}

            <button onClick={handleAdd} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground">
              {t("Добавить", "Add")}
            </button>
          </motion.div>
        ) : (
          <motion.button whileTap={{ scale: 0.97 }} onClick={() => setShowAdd(true)}
            className="w-full card-glass p-3 flex items-center justify-center gap-2 text-primary font-semibold text-xs">
            <Plus size={16} />
            {t("Добавить привычку", "Add Habit")}
          </motion.button>
        )}
      </AnimatePresence>

      {habitCategories.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {habitCategories.map((cat) => (
            <div key={cat.id} className="flex items-center gap-1 bg-secondary px-2 py-1 rounded-lg text-[10px] text-muted-foreground">
              {cat.name}
              <button onClick={() => removeHabitCategory(cat.id)} className="hover:text-expense"><X size={10} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default HabitTracker;
