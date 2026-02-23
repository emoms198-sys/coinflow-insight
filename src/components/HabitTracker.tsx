import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Trash2, X, CheckCircle2, Circle, Clock, Zap } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { toast } from "sonner";

const HabitTracker = () => {
  const { habits, addHabit, removeHabit, toggleHabit, t } = useFinance();
  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("08:00");
  const [duration, setDuration] = useState("30");

  const today = new Date().toISOString().split("T")[0];

  const handleAdd = () => {
    if (!title.trim()) return;
    addHabit(title.trim(), time, Number(duration) || 30);
    setTitle("");
    setTime("08:00");
    setDuration("30");
    setShowAdd(false);
  };

  const handleToggle = (id: string) => {
    const message = toggleHabit(id);
    if (message) {
      toast.success(message);
    }
  };

  const completedToday = habits.filter((h) => h.completedDates.includes(today)).length;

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

      {habits.map((habit) => {
        const isDone = habit.completedDates.includes(today);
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
              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                <Clock size={10} /> {habit.time} · {habit.durationMinutes} {t("мин", "min")}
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
            </div>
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
    </div>
  );
};

export default HabitTracker;
