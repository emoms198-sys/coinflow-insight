import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, BookOpen } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";

const Diary = () => {
  const { diaryEntries, addDiaryEntry, removeDiaryEntry, t } = useFinance();
  const [text, setText] = useState("");

  const handleAdd = () => {
    if (!text.trim()) return;
    addDiaryEntry(text.trim());
    setText("");
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div className="flex items-center gap-2">
        <BookOpen size={20} className="text-primary" />
        <h1 className="text-xl font-bold text-foreground">{t("Дневник", "Diary")}</h1>
      </div>

      {/* New Entry */}
      <div className="card-glass p-4 space-y-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t("Напишите свои мысли...", "Write your thoughts...")}
          rows={4}
          className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary resize-none"
        />
        <button onClick={handleAdd}
          className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2">
          <Plus size={16} />
          {t("Сохранить запись", "Save Entry")}
        </button>
      </div>

      {/* Entries */}
      {diaryEntries.map((entry, i) => (
        <motion.div key={entry.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }} className="card-glass p-4">
          <div className="flex items-start justify-between mb-2">
            <p className="text-[10px] text-muted-foreground">{formatDate(entry.date)}</p>
            <button onClick={() => removeDiaryEntry(entry.id)} className="text-muted-foreground hover:text-expense">
              <Trash2 size={14} />
            </button>
          </div>
          <p className="text-sm text-secondary-foreground leading-relaxed whitespace-pre-wrap">{entry.text}</p>
        </motion.div>
      ))}

      {diaryEntries.length === 0 && (
        <div className="text-center py-8">
          <BookOpen size={32} className="text-muted-foreground mx-auto mb-2 opacity-40" />
          <p className="text-sm text-muted-foreground">{t("Пока нет записей", "No entries yet")}</p>
        </div>
      )}
    </div>
  );
};

export default Diary;
