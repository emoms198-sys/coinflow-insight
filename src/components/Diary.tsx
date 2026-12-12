import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { Plus, Trash2, BookOpen, Edit3, Save, X, ChevronLeft, ChevronRight, CheckSquare, FileText, ListFilter, Download, Brain, Sparkles } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { Checkbox } from "@/components/ui/checkbox";
import { downloadCsv } from "@/lib/csvExport";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import MindMap from "./MindMap";
import { ShareResultButton } from "@/components/chat/ShareResultButton";

const ENTRIES_PER_PAGE = 7;

type DiaryFilter = "all" | "notes" | "tasks";

interface TemplateBranch {
  title: string;
  children?: string[];
}
interface Template {
  id: string;
  name: string;
  name_en: string | null;
  category: string | null;
  structure: (TemplateBranch | string)[];
}

const normalizeBranches = (structure: (TemplateBranch | string)[]): TemplateBranch[] =>
  (structure || []).map((s) => (typeof s === "string" ? { title: s } : s));

const Diary = () => {
  const { diaryEntries, addDiaryEntry, removeDiaryEntry, updateDiaryEntry, toggleDiaryTask, t, language } = useFinance();
  const [text, setText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [entryType, setEntryType] = useState<"note" | "task" | "mindmap">("note");
  const [filter, setFilter] = useState<DiaryFilter>("all");
  const [page, setPage] = useState(0);
  const [mindMapNote, setMindMapNote] = useState<{ id: string; text: string } | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [templateSearch, setTemplateSearch] = useState("");
  const [generatingMap, setGeneratingMap] = useState(false);

  useEffect(() => {
    if (entryType !== "mindmap" || templates.length > 0) return;
    supabase.from("mindmap_templates").select("*").order("sort_order").then(({ data }) => {
      if (data) setTemplates(data as any);
    });
  }, [entryType, templates.length]);

  // Lock page scroll while templates modal is open. Uses position:fixed on body
  // to prevent iOS Safari rubber-band scrolling behind the modal.
  useEffect(() => {
    if (!showTemplates) return;
    const scrollY = window.scrollY;
    const body = document.body;
    const prev = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    body.style.overflow = "hidden";
    return () => {
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.left = prev.left;
      body.style.right = prev.right;
      body.style.width = prev.width;
      body.style.overflow = prev.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [showTemplates]);

  const filteredTemplates = templates.filter((tpl) => {
    const q = templateSearch.trim().toLowerCase();
    if (!q) return true;
    const name = (language === "ru" ? tpl.name : (tpl.name_en || tpl.name)).toLowerCase();
    const branches = normalizeBranches(tpl.structure);
    const struct = branches
      .flatMap((b) => [b.title, ...(b.children || [])])
      .join(" ")
      .toLowerCase();
    return name.includes(q) || struct.includes(q);
  });

  const buildMindMapNodes = async (
    entryId: string,
    rootTitle: string,
    branchDefs: TemplateBranch[],
  ) => {
    const { data: userData } = await supabase.auth.getUser();
    const uid = userData.user?.id;
    if (!uid) return false;
    const { data: rootData, error: rootErr } = await supabase
      .from("mind_map_nodes")
      .insert({
        user_id: uid, note_id: entryId, parent_id: null,
        title: rootTitle, description: rootTitle,
        position_x: 0, position_y: 0, is_root: true, color: "green",
      })
      .select().single();
    if (rootErr || !rootData) {
      toast.error(rootErr?.message || "Error");
      return false;
    }
    const palette = ["green", "blue", "purple", "orange", "pink", "cyan", "yellow"];
    const branchInserts = branchDefs.map((b, i) => {
      const angle = (i / Math.max(1, branchDefs.length)) * Math.PI * 2 - Math.PI / 2;
      const radius = 280;
      return {
        user_id: uid,
        note_id: entryId,
        parent_id: rootData.id,
        title: b.title,
        description: "",
        position_x: Math.cos(angle) * radius,
        position_y: Math.sin(angle) * radius,
        is_root: false,
        color: palette[i % palette.length],
      };
    });
    if (branchInserts.length > 0) {
      const { data: branchRows } = await supabase
        .from("mind_map_nodes")
        .insert(branchInserts)
        .select();
      if (branchRows) {
        const subInserts: any[] = [];
        branchRows.forEach((branchRow: any, i: number) => {
          const children = branchDefs[i]?.children || [];
          if (children.length === 0) return;
          const parentAngle =
            (i / Math.max(1, branchDefs.length)) * Math.PI * 2 - Math.PI / 2;
          const subRadius = 170;
          const spread = Math.PI / 2;
          children.forEach((childTitle, j) => {
            const tt = children.length === 1 ? 0 : j / (children.length - 1) - 0.5;
            const angle = parentAngle + tt * spread;
            subInserts.push({
              user_id: uid,
              note_id: entryId,
              parent_id: branchRow.id,
              title: childTitle,
              description: "",
              position_x: branchRow.position_x + Math.cos(angle) * subRadius,
              position_y: branchRow.position_y + Math.sin(angle) * subRadius,
              is_root: false,
              color: palette[i % palette.length],
            });
          });
        });
        if (subInserts.length > 0) {
          await supabase.from("mind_map_nodes").insert(subInserts);
        }
      }
    }
    return true;
  };

  const handleAdd = async () => {
    if (entryType === "mindmap") {
      if (!text.trim()) {
        setShowTemplates(true);
        return;
      }
      const idea = text.trim();
      setGeneratingMap(true);
      try {
        const entry = await addDiaryEntry(idea, "note");
        if (!entry) {
          toast.error(t("Не удалось создать заметку", "Failed to create note"));
          return;
        }
        const { data, error } = await supabase.functions.invoke("cube_ai", {
          body: { user_id: (await supabase.auth.getUser()).data.user?.id, section: "diary", action: "mindmap", data: { note: idea } },
        });
        let parsed: { title?: string; branches?: TemplateBranch[] } | null = null;
        if (!error && data?.text) {
          const raw = String(data.text);
          const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
          const jsonStr = fenced ? fenced[1] : raw;
          const start = jsonStr.indexOf("{");
          if (start !== -1) {
            try { parsed = JSON.parse(jsonStr.slice(start)); } catch {}
          }
        }
        const branches = Array.isArray(parsed?.branches) ? parsed!.branches! : [];
        const rootTitle = parsed?.title?.trim() || idea;
        if (branches.length === 0) {
          toast.error(t("AI не смог построить карту, попробуй ещё раз", "AI couldn't build the map, try again"));
        }
        await buildMindMapNodes(entry.id, rootTitle, branches);
        setText("");
        setMindMapNote({ id: entry.id, text: entry.text });
      } catch (e: any) {
        toast.error(e?.message || "Error");
      } finally {
        setGeneratingMap(false);
      }
      return;
    }
    if (!text.trim()) return;
    if (entryType === "task") {
      const lines = text.split(/\n/).map(l => l.trim()).filter(l => l.length > 0);
      lines.forEach(line => addDiaryEntry(line, "task"));
    } else {
      addDiaryEntry(text.trim(), "note");
    }
    setText("");
    setPage(0);
  };

  const handleUseTemplate = async (tpl: Template) => {
    const title = language === "ru" ? tpl.name : (tpl.name_en || tpl.name);
    const entry = await addDiaryEntry(title, "note");
    if (!entry) {
      toast.error(t("Не удалось создать заметку", "Failed to create note"));
      return;
    }
    const ok = await buildMindMapNodes(entry.id, title, normalizeBranches(tpl.structure));
    if (!ok) return;
    setShowTemplates(false);
    setText("");
    setMindMapNote({ id: entry.id, text: entry.text });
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
          placeholder={entryType === "note" ? t("Напишите свои мысли...", "Write your thoughts...") : entryType === "mindmap" ? t("Опиши идею или нишу — AI построит карту с разделами...", "Describe your idea or niche — AI will build a map with sections...") : t("Каждая строка = отдельная задача\nНапример:\nКупить продукты\nПозвонить маме\nОплатить счёт", "Each line = separate task\nE.g.:\nBuy groceries\nCall mom\nPay bills")}
          rows={3}
          className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary resize-none"
        />
        {entryType === "mindmap" && (
          <button
            onClick={() => setShowTemplates(true)}
            className="w-full py-2 rounded-xl text-xs font-semibold bg-secondary text-primary flex items-center justify-center gap-1.5 hover:bg-secondary/70 transition-colors"
          >
            <Sparkles size={14} />
            {t("Создать из шаблона", "Create from template")}
          </button>
        )}
        <button onClick={handleAdd}
          disabled={generatingMap}
          className="w-full py-2.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2 disabled:opacity-60">
          {entryType === "mindmap" && generatingMap ? (
            <>
              <Sparkles size={16} className="animate-pulse" />
              {t("AI строит карту...", "AI is building the map...")}
            </>
          ) : (
            <>
              <Plus size={16} />
              {entryType === "mindmap" ? t("Создать карту", "Create map") : t("Сохранить запись", "Save Entry")}
            </>
          )}
        </button>
      </div>

      {/* Templates modal — rendered via portal so ancestor transforms
          (framer-motion) don't break position:fixed on mobile. */}
      {showTemplates && createPortal(
        <div
          className="fixed inset-0 z-[100] bg-background/90 backdrop-blur-sm flex items-stretch sm:items-center justify-center sm:p-4"
          style={{ touchAction: "none", overscrollBehavior: "contain" }}
          onClick={() => setShowTemplates(false)}
          onTouchMove={(e) => {
            // Prevent background scroll on iOS when touching the backdrop.
            if (e.target === e.currentTarget) e.preventDefault();
          }}
        >
          <div
            className="w-full sm:max-w-md bg-card border border-border sm:rounded-2xl rounded-none flex flex-col h-full sm:h-[85vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-primary" />
                <p className="text-sm font-bold text-foreground">{t("Выберите шаблон", "Choose a template")}</p>
              </div>
              <button onClick={() => setShowTemplates(false)} className="text-muted-foreground p-1 -m-1">
                <X size={18} />
              </button>
            </div>
            <div className="px-4 pb-3 shrink-0">
              <input
                type="text"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder={t("Поиск шаблонов...", "Search templates...")}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2 placeholder:text-muted-foreground outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div
              className="flex-1 min-h-0 overflow-y-auto px-4 pb-6 space-y-2"
              style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y", overscrollBehavior: "contain" }}
            >
              {templates.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">{t("Загрузка...", "Loading...")}</p>
              )}
              {templates.length > 0 && filteredTemplates.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-6">{t("Ничего не найдено", "Nothing found")}</p>
              )}
              {filteredTemplates.map((tpl) => {
                const branches = normalizeBranches(tpl.structure);
                const totalChildren = branches.reduce((acc, b) => acc + (b.children?.length || 0), 0);
                return (
                  <button
                    key={tpl.id}
                    onClick={() => handleUseTemplate(tpl)}
                    className="w-full text-left p-3 rounded-xl bg-secondary hover:bg-primary/10 hover:ring-1 hover:ring-primary transition-all"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <p className="text-sm font-semibold text-foreground">
                        {language === "ru" ? tpl.name : (tpl.name_en || tpl.name)}
                      </p>
                      <span className="text-[9px] font-semibold text-muted-foreground shrink-0">
                        {branches.length} · {totalChildren}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {branches.slice(0, 8).map((b, i) => (
                        <span
                          key={i}
                          className="text-[10px] px-2 py-0.5 rounded-full bg-background text-muted-foreground"
                        >
                          {b.title}
                        </span>
                      ))}
                      {branches.length > 8 && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-background text-muted-foreground">
                          +{branches.length - 8}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body
      )}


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
              {entry.entryType === "task" && editingId !== entry.id && <ShareResultButton draft={{ resultType: "task", title: entry.text.slice(0, 160), data: { [t("Статус", "Status")]: entry.completed ? t("Выполнено", "Completed") : t("В работе", "In progress"), [t("Дата", "Date")]: formatDate(entry.date) }, sourcePath: "/", resultDate: entry.date.slice(0, 10) }} />}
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
