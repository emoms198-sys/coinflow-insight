import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CalendarDays, Check, Download, Feather, Image as ImageIcon, ListChecks, Network, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { supabase } from "@/integrations/supabase/client";
import { useFinance, type DiaryEntry } from "@/contexts/FinanceContext";
import { dayKey, daysWithEntries, entryExcerpt, entryTitle, filterEntries, moodLabel, type DiaryKind } from "@/lib/diary/entries";
import { downloadCsv } from "@/lib/csvExport";
import { ShareResultButton } from "@/components/chat/ShareResultButton";
import { DiaryEditor } from "./diary/DiaryEditor";
import { MindMapCreate } from "./mindmap/MindMapCreate";
import MindMap from "./MindMap";

const PAGE = 12;
const MAPS_KEY = ["diary-map-ids"];

const Diary = () => {
  const { diaryEntries, addDiaryEntry, removeDiaryEntry, updateDiaryEntry, toggleDiaryTask, t, language, dataLoaded } = useFinance();
  const queryClient = useQueryClient();
  const locale = language === "ru" ? "ru-RU" : "en-US";
  const [kind, setKind] = useState<DiaryKind>("all");
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [editor, setEditor] = useState<{ entry: DiaryEntry | null; key: string } | null>(null);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [tasksText, setTasksText] = useState("");
  const [editingTask, setEditingTask] = useState<{ id: string; text: string } | null>(null);
  const [createMap, setCreateMap] = useState(false);
  const [mindMap, setMindMap] = useState<{ id: string; text: string } | null>(null);

  // Which entries carry a mind map, so they can be marked and filtered.
  const maps = useQuery<Set<string>>({
    queryKey: MAPS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("mind_map_nodes").select("note_id").eq("is_root", true).not("note_id", "is", null);
      if (error) throw error;
      return new Set((data ?? []).map((row) => row.note_id as string));
    },
  });
  const mapIds = maps.data ?? new Set<string>();

  const filtered = useMemo(() => filterEntries(diaryEntries, { query, day, kind, mapIds }), [diaryEntries, query, day, kind, mapIds]);
  const marked = useMemo(() => [...daysWithEntries(diaryEntries)].map((key) => new Date(`${key}T12:00:00`)), [diaryEntries]);
  const shown = filtered.slice(0, limit);
  const today = new Date();

  const openMindMap = (id: string, text: string) => { setEditor(null); setMindMap({ id, text }); };
  const closeMindMap = () => { setMindMap(null); queryClient.invalidateQueries({ queryKey: MAPS_KEY }); };

  const addTasks = () => {
    const lines = tasksText.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!lines.length) return;
    lines.forEach((line) => addDiaryEntry(line, "task"));
    setTasksText(""); setTasksOpen(false);
  };

  const exportCsv = () => {
    const headers = [t("Дата", "Date"), t("Заголовок", "Title"), t("Текст", "Text"), t("Тип", "Type"), t("Настроение", "Mood"), t("Благодарности", "Gratitude"), t("Итоги дня", "Day summary"), t("Уроки", "Lessons"), t("Выполнено", "Completed")];
    const rows = diaryEntries.map((entry) => [
      new Date(entry.date).toLocaleString(locale), entry.title, entry.text,
      entry.entryType === "task" ? t("Задача", "Task") : t("Заметка", "Note"), moodLabel(entry.mood, language),
      entry.gratitude, entry.summary, entry.lessons,
      entry.entryType === "task" ? (entry.completed ? t("Да", "Yes") : t("Нет", "No")) : "",
    ]);
    downloadCsv("diary.csv", headers, rows);
  };

  const kinds: { id: DiaryKind; label: string }[] = [
    { id: "all", label: t("Все", "All") }, { id: "journal", label: t("Записи", "Entries") },
    { id: "tasks", label: t("Задачи", "Tasks") }, { id: "maps", label: t("Карты", "Maps") },
  ];
  const iconButton = "grid h-10 w-10 place-items-center rounded-full text-paper-muted transition-colors hover:text-paper-ink aria-pressed:text-paper-glow";

  return (
    <div className="diary-paper min-h-screen" data-testid="diary">
      <div className="mx-auto max-w-md space-y-5 px-5 pb-28 pt-10">
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.28em] text-paper-muted">{t("Дневник", "Diary")}</p>
            <h1 className="mt-1 font-display text-[2.1rem] font-semibold leading-none text-paper-ink">{today.toLocaleDateString(locale, { day: "numeric", month: "long" })}</h1>
            <p className="mt-1 font-display text-base italic text-paper-muted">{today.toLocaleDateString(locale, { weekday: "long" })}</p>
          </div>
          <div className="flex shrink-0">
            <button type="button" className={iconButton} aria-pressed={searchOpen} aria-label={t("Поиск по записям", "Search entries")} onClick={() => { setSearchOpen((value) => !value); if (searchOpen) setQuery(""); }}><Search size={18} /></button>
            <button type="button" className={iconButton} aria-pressed={calendarOpen} aria-label={t("Календарь записей", "Entries calendar")} onClick={() => setCalendarOpen((value) => !value)}><CalendarDays size={18} /></button>
            <button type="button" className={iconButton} aria-label={t("Экспорт в CSV", "Export CSV")} onClick={exportCsv}><Download size={18} /></button>
          </div>
        </header>

        <motion.button
          type="button" whileTap={{ scale: 0.985 }} onClick={() => setEditor({ entry: null, key: `new-${Date.now()}` })} data-testid="diary-new"
          className="diary-sheet group flex w-full items-center gap-4 p-5 text-left"
        >
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-paper-glow/40 text-paper-glow transition-transform group-hover:rotate-[-8deg]"><Feather size={20} /></span>
          <span className="min-w-0">
            <span className="block font-display text-2xl font-semibold leading-tight text-paper-ink">{t("Новая запись", "New entry")}</span>
            <span className="block text-xs text-paper-muted">{t("Чистая страница на сегодня", "A clean page for today")}</span>
          </span>
        </motion.button>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="diary-chip justify-center py-2.5" aria-pressed={tasksOpen} onClick={() => setTasksOpen((value) => !value)}><ListChecks size={14} />{t("Добавить задачи", "Add tasks")}</button>
          <button type="button" className="diary-chip justify-center py-2.5" onClick={() => setCreateMap(true)}><Network size={14} />{t("Майнд-карта", "Mind map")}</button>
        </div>

        <AnimatePresence initial={false}>
          {tasksOpen && (
            <motion.div key="tasks" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="diary-sheet space-y-3 p-4">
                <textarea value={tasksText} onChange={(event) => setTasksText(event.target.value)} rows={3} autoFocus aria-label={t("Новые задачи", "New tasks")}
                  placeholder={t("Каждая строка — отдельная задача", "Each line is a separate task")} className="diary-field font-diary text-base leading-relaxed" />
                <button type="button" onClick={addTasks} disabled={!tasksText.trim()} className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40"><Plus size={16} />{t("Добавить", "Add")}</button>
              </div>
            </motion.div>
          )}
          {searchOpen && (
            <motion.div key="search" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="flex items-center gap-2 border-b border-paper-line pb-2">
                <Search size={15} className="shrink-0 text-paper-muted" />
                <input value={query} autoFocus onChange={(event) => { setQuery(event.target.value); setLimit(PAGE); }} placeholder={t("Найти в записях…", "Search in entries…")} aria-label={t("Поиск по записям", "Search entries")} className="diary-field text-base" />
                {query && <button type="button" onClick={() => setQuery("")} aria-label={t("Очистить поиск", "Clear search")} className="text-paper-muted"><X size={15} /></button>}
              </div>
            </motion.div>
          )}
          {calendarOpen && (
            <motion.div key="calendar" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <div className="diary-sheet p-2" data-testid="diary-calendar">
                <Calendar
                  mode="single" weekStartsOn={1}
                  selected={day ? new Date(`${day}T12:00:00`) : undefined}
                  onSelect={(date) => { setDay(date ? dayKey(date) : null); setLimit(PAGE); }}
                  modifiers={{ written: marked }}
                  modifiersClassNames={{ written: "font-semibold text-paper-glow underline decoration-paper-glow/60 underline-offset-4" }}
                  className="mx-auto"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap items-center gap-1.5">
          {kinds.map((item) => <button key={item.id} type="button" className="diary-chip" aria-pressed={kind === item.id} onClick={() => { setKind(item.id); setLimit(PAGE); }}>{item.label}</button>)}
          {day && <button type="button" className="diary-chip" aria-pressed onClick={() => setDay(null)}>{new Date(`${day}T12:00:00`).toLocaleDateString(locale, { day: "numeric", month: "short" })}<X size={12} /></button>}
          <span className="ml-auto text-[11px] tabular-nums text-paper-muted" data-testid="diary-count">{filtered.length}</span>
        </div>

        <div className="space-y-3" data-testid="diary-list">
          {!dataLoaded && diaryEntries.length === 0 && Array.from({ length: 3 }, (_, index) => <div key={index} className="diary-sheet h-24 animate-pulse" />)}

          {shown.map((entry, index) => entry.entryType === "task" ? (
            <motion.div key={entry.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.03 }} className="flex items-start gap-3 border-b border-paper-line pb-3" data-testid="diary-task">
              <button type="button" role="checkbox" aria-checked={entry.completed} aria-label={entry.completed ? t("Вернуть в работу", "Mark as not done") : t("Отметить выполненной", "Mark as done")} onClick={() => toggleDiaryTask(entry.id)}
                className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border transition-colors ${entry.completed ? "border-primary bg-primary text-primary-foreground" : "border-paper-muted/60"}`}>
                {entry.completed && <Check size={14} />}
              </button>
              <div className="min-w-0 flex-1">
                {editingTask?.id === entry.id ? (
                  <input autoFocus value={editingTask.text} aria-label={t("Текст задачи", "Task text")} onChange={(event) => setEditingTask({ id: entry.id, text: event.target.value })}
                    onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); if (event.key === "Escape") setEditingTask(null); }}
                    onBlur={() => { const text = editingTask.text.trim(); if (text && text !== entry.text) updateDiaryEntry(entry.id, text); setEditingTask(null); }}
                    className="diary-field font-diary text-base" />
                ) : (
                  <p className={`font-diary text-base leading-relaxed [overflow-wrap:anywhere] ${entry.completed ? "text-paper-muted line-through" : "text-paper-ink"}`}>{entry.text}</p>
                )}
                <p className="mt-0.5 text-[11px] text-paper-muted">{new Date(entry.date).toLocaleDateString(locale, { day: "numeric", month: "long" })}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2.5 pt-1 text-paper-muted">
                <ShareResultButton draft={{ resultType: "task", title: entry.text.slice(0, 160), data: { [t("Статус", "Status")]: entry.completed ? t("Выполнено", "Completed") : t("В работе", "In progress"), [t("Дата", "Date")]: new Date(entry.date).toLocaleDateString(locale) }, sourcePath: "/", resultDate: entry.date.slice(0, 10) }} />
                <button type="button" aria-label={t("Изменить задачу", "Edit task")} onClick={() => setEditingTask({ id: entry.id, text: entry.text })} className="hover:text-paper-ink"><Pencil size={14} /></button>
                <button type="button" aria-label={t("Удалить задачу", "Delete task")} onClick={() => removeDiaryEntry(entry.id)} className="hover:text-destructive"><Trash2 size={14} /></button>
              </div>
            </motion.div>
          ) : (
            <motion.div key={entry.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.03 }} className="diary-sheet relative" data-testid="diary-entry">
              <button type="button" onClick={() => setEditor({ entry, key: entry.id })} className="flex w-full gap-4 p-4 text-left" aria-label={`${t("Открыть запись", "Open entry")}: ${entryTitle(entry, t("Без названия", "Untitled"))}`}>
                <span className="w-11 shrink-0 text-center">
                  <span className="block font-display text-[2rem] font-semibold leading-none text-paper-glow">{new Date(entry.date).getDate()}</span>
                  <span className="mt-1 block text-[10px] uppercase tracking-widest text-paper-muted">{new Date(entry.date).toLocaleDateString(locale, { month: "short" }).replace(".", "")}</span>
                </span>
                <span className="min-w-0 flex-1 border-l border-paper-line pl-4">
                  <span className="block truncate font-display text-xl font-semibold leading-snug text-paper-ink">{entryTitle(entry, t("Без названия", "Untitled"))}</span>
                  {entryExcerpt(entry) && <span className="mt-1 line-clamp-3 font-diary text-sm leading-relaxed text-paper-ink/75 [overflow-wrap:anywhere]">{entryExcerpt(entry)}</span>}
                  <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-paper-muted">
                    <span>{new Date(entry.date).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>
                    {entry.mood && <span>{moodLabel(entry.mood, language)}</span>}
                    {entry.photos.length > 0 && <span className="inline-flex items-center gap-1"><ImageIcon size={11} />{entry.photos.length}</span>}
                  </span>
                </span>
              </button>
              {mapIds.has(entry.id) && (
                <button type="button" onClick={() => openMindMap(entry.id, entry.title || entry.text)} className="diary-chip absolute right-3 top-3 bg-paper" aria-label={t("Открыть майнд-карту", "Open the mind map")} data-testid="diary-open-map"><Network size={12} />{t("Карта", "Map")}</button>
              )}
            </motion.div>
          ))}

          {dataLoaded && filtered.length === 0 && (
            <div className="py-12 text-center" data-testid="diary-empty">
              <BookOpen size={30} className="mx-auto text-paper-muted/50" />
              <p className="mt-3 font-display text-xl text-paper-ink">{query || day || kind !== "all" ? t("Ничего не найдено", "Nothing found") : t("Первая страница ждёт вас", "The first page is waiting")}</p>
              <p className="mt-1 text-sm text-paper-muted">{query || day || kind !== "all" ? t("Измените поиск, день или фильтр.", "Change the search, day or filter.") : t("Несколько строк в день — и дневник станет привычкой.", "A few lines a day and the diary becomes a habit.")}</p>
            </div>
          )}

          {filtered.length > limit && <button type="button" className="diary-chip mx-auto flex" onClick={() => setLimit((value) => value + PAGE)}>{t("Показать ещё", "Show more")} · {filtered.length - limit}</button>}
        </div>
      </div>

      <AnimatePresence>
        {editor && <DiaryEditor key={editor.key} entry={editor.entry} onClose={() => setEditor(null)} onOpenMindMap={openMindMap} />}
      </AnimatePresence>
      <MindMapCreate open={createMap} onOpenChange={setCreateMap} onCreated={(id, text) => { queryClient.invalidateQueries({ queryKey: MAPS_KEY }); setMindMap({ id, text }); }} />
      {mindMap && <MindMap noteId={mindMap.id} noteText={mindMap.text} onBack={closeMindMap} />}
    </div>
  );
};

export default Diary;
