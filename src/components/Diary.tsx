import { useState } from "react";
import { motion } from "framer-motion";
import { Plus, Trash2, BookOpen, Edit3, Save, X, ChevronLeft, ChevronRight, CheckSquare, FileText, ListFilter, Download, Brain } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { Checkbox } from "@/components/ui/checkbox";
import { downloadCsv } from "@/lib/csvExport";
import MindMap from "./MindMap";

const ENTRIES_PER_PAGE = 7;

type DiaryFilter = "all" | "notes" | "tasks";

const Diary = () => {
  const { diaryEntries, addDiaryEntry, removeDiaryEntry, updateDiaryEntry, toggleDiaryTask, t } = useFinance();
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [entryType, setEntryType] = useState<"note" | "task" | "mindmap">("note");
  const [filter, setFilter] = useState<DiaryFilter>("all");
  const [page, setPage] = useState(0);
  const [mindMapNote, setMindMapNote] = useState<{ id: string; text: string } | null>(null);

  const handleAdd = async () => {
    if (!text.trim()) return;
    if (entryType === "task") {
      const lines = text.split(/\n/).map(l => l.trim()).filter(l => l.length > 0);
      lines.forEach(line => addDiaryEntry(line, "task"));
    } else if (entryType === "mindmap") {
      const entry = await addDiaryEntry(text.trim(), "note");
      if (entry) {
        setMindMapNote({ id: entry.id, text: entry.text });
      }
    } else {
      addDiaryEntry(text.trim(), "note");
    }
    setText("");
    setPage(0);
  };

  const startEdit = (id: string, currentText: string) => {
    setEditingId(id);
    setEditText(currentText);
  };

  const saveEdit = () => {
    if (!editingId || !editText.trim()) return;
    updateDiaryEntry(editingId, editText.trim());
    setEditingId(null);
    setEditText("");
  };

  const formatDate = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  };

  const filtered = diaryEntries.filter((e) => {
    if (filter === "notes") return e.entryType === "note";
    if (filter === "tasks") return e.entryType === "task";
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ENTRIES_PER_PAGE));
  const currentPage = Math.min(page, totalPages - 1);
  const pageEntries = filtered.slice(currentPage * ENTRIES_PER_PAGE, (currentPage + 1) * ENTRIES_PER_PAGE);

  if (mindMapNote) {
    return (
      <MindMap
        noteId={mindMapNote.id}
        noteText={mindMapNote.text}
        onBack={() => setMindMapNote(null)}
      />
    );
  }

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookOpen size={20} className="text-primary" />
          <h1 className="text-xl font-bold text-foreground">{t("Дневник", "Diary")}</h1>
        </div>
        <button
          onClick={() => {
            const headers = [t("Дата", "Date"), t("Текст", "Text"), t("Тип", "Type"), t("Выполнено", "Completed")];
            const rows = diaryEntries.map((e) => [
              new Date(e.date).toLocaleString(),
              e.text,
              e.entryType === "task" ? t("Задача", "Task") : t("Заметка", "Note"),
              e.entryType === "task" ? (e.completed ? t("Да", "Yes") : t("Нет", "No")) : "",
            ]);
            downloadCsv("diary.csv", headers, rows);
          }}
          className="p-2 rounded-xl bg-secondary text-muted-foreground hover:text-primary transition-colors"
          title={t("Экспорт в CSV", "Export CSV")}
        >
          <Download size={16} />
        </button>
      </div>

      <div className="card-glass p-4 space-y-3">
        {/* Entry type toggle */}
        <div className="flex gap-2">
          <button
            onClick={() => setEntryType("note")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${entryType === "note" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
          >
            <FileText size={14} />
            {t("Заметка", "Note")}
          </button>
          <button
            onClick={() => setEntryType("task")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${entryType === "task" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
          >
            <CheckSquare size={14} />
            {t("Задача", "Task")}
          </button>
          <button
            onClick={() => setEntryType("mindmap")}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${entryType === "mindmap" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
          >
            <Brain size={14} />
            {t("Mind-карта", "Mind Map")}
          </button>
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={entryType === "note" ? t("Напишите свои мысли...", "Write your thoughts...") : entryType === "mindmap" ? t("Название центральной идеи...", "Central idea title...") : t("Каждая строка = отдельная задача\nНапример:\nКупить продукты\nПозвонить маме\nОплатить счёт", "Each line = separate task\nE.g.:\nBuy groceries\nCall mom\nPay bills")}
          rows={3}
          className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary resize-none"
        />
        <button onClick={handleAdd}
          className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2">
          <Plus size={16} />
          {t("Сохранить запись", "Save Entry")}
        </button>
      </div>

      {/* Filter */}
      <div className="flex items-center gap-2">
        <ListFilter size={14} className="text-muted-foreground" />
        {(["all", "notes", "tasks"] as DiaryFilter[]).map((f) => (
          <button
            key={f}
            onClick={() => { setFilter(f); setPage(0); }}
            className={`px-3 py-1 rounded-full text-[10px] font-semibold transition-colors ${filter === f ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
          >
            {f === "all" ? t("Все", "All") : f === "notes" ? t("Заметки", "Notes") : t("Задачи", "Tasks")}
          </button>
        ))}
      </div>

      {/* Page indicator */}
      {filtered.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-[10px] text-muted-foreground">
            {t(`Страница ${currentPage + 1} из ${totalPages}`, `Page ${currentPage + 1} of ${totalPages}`)}
          </p>
          <p className="text-[10px] text-muted-foreground">
            {filtered.length} {t("записей", "entries")}
          </p>
        </div>
      )}

      {pageEntries.map((entry, i) => (
        <motion.div key={entry.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05 }} className="card-glass p-4">
          <div className="flex items-start justify-between mb-2">
            <div className="flex items-center gap-2">
              {entry.entryType === "task" && (
                <Checkbox
                  checked={entry.completed}
                  onCheckedChange={() => toggleDiaryTask(entry.id)}
                  className="mt-0.5"
                />
              )}
              <div>
                <p className="text-[10px] text-muted-foreground">{formatDate(entry.date)}</p>
                <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${entry.entryType === "task" ? "bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground"}`}>
                  {entry.entryType === "task" ? t("Задача", "Task") : t("Заметка", "Note")}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {entry.entryType === "note" && editingId !== entry.id && (
                <button
                  onClick={() => setMindMapNote({ id: entry.id, text: entry.text })}
                  className="text-muted-foreground hover:text-primary"
                  title={t("Открыть Mind-карту", "Open Mind Map")}
                >
                  <Brain size={14} />
                </button>
              )}
              {editingId !== entry.id && (
                <button onClick={() => startEdit(entry.id, entry.text)} className="text-muted-foreground hover:text-primary">
                  <Edit3 size={14} />
                </button>
              )}
              <button onClick={() => removeDiaryEntry(entry.id)} className="text-muted-foreground hover:text-destructive">
                <Trash2 size={14} />
              </button>
            </div>
          </div>
          {editingId === entry.id ? (
            <div className="space-y-2">
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={4}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary resize-none"
              />
              <div className="flex gap-2">
                <button onClick={() => setEditingId(null)}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold bg-secondary text-muted-foreground flex items-center justify-center gap-1">
                  <X size={12} /> {t("Отмена", "Cancel")}
                </button>
                <button onClick={saveEdit}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-1">
                  <Save size={12} /> {t("Сохранить", "Save")}
                </button>
              </div>
            </div>
          ) : (
            <>
              <p className={`text-sm text-secondary-foreground leading-relaxed whitespace-pre-wrap ${entry.entryType === "task" && entry.completed ? "line-through opacity-50" : ""}`}>
                {entry.text}
              </p>
            </>
          )}
        </motion.div>
      ))}

      {filtered.length === 0 && (
        <div className="text-center py-8">
          <BookOpen size={32} className="text-muted-foreground mx-auto mb-2 opacity-40" />
          <p className="text-sm text-muted-foreground">{t("Пока нет записей", "No entries yet")}</p>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={() => setPage(Math.max(0, currentPage - 1))}
            disabled={currentPage === 0}
            className="p-2 rounded-xl bg-secondary text-muted-foreground disabled:opacity-30 hover:bg-primary hover:text-primary-foreground transition-colors"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-1">
            {Array.from({ length: totalPages }, (_, i) => (
              <button
                key={i}
                onClick={() => setPage(i)}
                className={`w-7 h-7 rounded-lg text-[10px] font-bold transition-colors ${i === currentPage ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <button
            onClick={() => setPage(Math.min(totalPages - 1, currentPage + 1))}
            disabled={currentPage >= totalPages - 1}
            className="p-2 rounded-xl bg-secondary text-muted-foreground disabled:opacity-30 hover:bg-primary hover:text-primary-foreground transition-colors"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
};

export default Diary;
