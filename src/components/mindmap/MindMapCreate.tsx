import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Search, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { buildMindMap } from "@/lib/mindmap/build";
import { BRANCH_COLORS, normalizeBranches, type TemplateBranch } from "@/lib/mindmap/tree";
import { toast } from "sonner";

interface Template { id: string; name: string; name_en: string | null; category: string | null; structure: (TemplateBranch | string)[] }

const SWATCH: Record<string, string> = { green: "152 70% 45%", blue: "214 90% 60%", purple: "268 78% 66%", orange: "26 94% 57%", yellow: "45 92% 56%", red: "0 82% 62%", gray: "220 10% 60%" };

/** Starts a new mind map: from a ready template or from an idea the assistant expands into branches. */
export function MindMapCreate({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: (entryId: string, text: string) => void }) {
  const { t, language, addDiaryEntry } = useFinance();
  const [idea, setIdea] = useState("");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { if (open) { setIdea(""); setSearch(""); setBusy(null); } }, [open]);

  const templates = useQuery<Template[]>({
    queryKey: ["mindmap-templates"],
    enabled: open,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("mindmap_templates").select("id,name,name_en,category,structure").order("sort_order");
      if (error) throw error;
      return (data ?? []) as unknown as Template[];
    },
  });

  const nameOf = (template: Template) => (language === "ru" ? template.name : template.name_en || template.name);
  const query = search.trim().toLowerCase();
  const shown = (templates.data ?? []).filter((template) => !query
    || nameOf(template).toLowerCase().includes(query)
    || normalizeBranches(template.structure).some((branch) => [branch.title, ...(branch.children ?? [])].join(" ").toLowerCase().includes(query)));

  const create = async (key: string, title: string, branches: TemplateBranch[]) => {
    setBusy(key);
    const entry = await addDiaryEntry(title, "note");
    if (!entry) { setBusy(null); toast.error(t("Не удалось создать карту", "Could not create the map")); return; }
    const error = await buildMindMap(entry.id, title, branches);
    setBusy(null);
    if (error) { toast.error(t("Не удалось создать карту", "Could not create the map")); return; }
    onOpenChange(false);
    onCreated(entry.id, entry.text);
  };

  const fromIdea = async () => {
    const text = idea.trim();
    if (!text) { create("blank", t("Новая карта", "New map"), []); return; }
    setBusy("idea");
    let title = text;
    let branches: TemplateBranch[] = [];
    try {
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await supabase.functions.invoke("cube_ai", { body: { user_id: userData.user?.id, section: "diary", action: "mindmap", data: { note: text } } });
      if (!error && data?.text) {
        const raw = String(data.text);
        const body = raw.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1] ?? raw;
        const start = body.indexOf("{");
        if (start !== -1) {
          const parsed = JSON.parse(body.slice(start, body.lastIndexOf("}") + 1));
          if (Array.isArray(parsed?.branches)) branches = parsed.branches;
          if (typeof parsed?.title === "string" && parsed.title.trim()) title = parsed.title.trim();
        }
      }
    } catch { /* The map is still created with the idea in the centre. */ }
    if (!branches.length) toast.info(t("Ветви не построились — карта создана с вашей идеей в центре", "Branches were not built — the map starts with your idea in the centre"));
    await create("idea", title.slice(0, 120), branches);
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) onOpenChange(next); }}>
      <DialogContent className="flex h-[85vh] max-w-md flex-col gap-3 overflow-hidden p-0" data-testid="mindmap-create">
        <DialogHeader className="px-5 pt-5">
          <DialogTitle>{t("Новая майнд-карта", "New mind map")}</DialogTitle>
          <DialogDescription>{t("Начните с шаблона или опишите идею.", "Start from a template or describe an idea.")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2 px-5">
          <textarea value={idea} onChange={(event) => setIdea(event.target.value)} rows={2} maxLength={500} aria-label={t("Идея карты", "Map idea")}
            placeholder={t("Опишите идею — ассистент предложит ветви. Пусто — чистая карта.", "Describe an idea and the assistant suggests branches. Empty — a blank map.")}
            className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-sm" />
          <Button className="w-full" onClick={fromIdea} disabled={!!busy}>
            {busy === "idea" || busy === "blank" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
            {idea.trim() ? t("Построить карту по идее", "Build a map from the idea") : t("Создать чистую карту", "Create a blank map")}
          </Button>
          <div className="relative pt-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-[calc(50%-2px)] text-muted-foreground" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Поиск шаблонов", "Search templates")} aria-label={t("Поиск шаблонов", "Search templates")}
              className="w-full rounded-xl bg-secondary py-2 pl-9 pr-3 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-ring md:text-sm" />
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-5 pb-5" data-testid="template-list" style={{ WebkitOverflowScrolling: "touch" }}>
          {templates.isLoading && <p className="py-6 text-center text-sm text-muted-foreground">{t("Загрузка…", "Loading…")}</p>}
          {templates.isError && <div className="space-y-2 py-6 text-center"><p className="text-sm text-muted-foreground">{t("Не удалось загрузить шаблоны.", "Could not load templates.")}</p><Button size="sm" variant="secondary" onClick={() => templates.refetch()}>{t("Повторить", "Retry")}</Button></div>}
          {templates.isSuccess && shown.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">{t("Ничего не найдено", "Nothing found")}</p>}
          {shown.map((template) => {
            const branches = normalizeBranches(template.structure);
            return (
              <button key={template.id} type="button" disabled={!!busy} onClick={() => create(template.id, nameOf(template), branches)} data-testid="mindmap-template"
                className="card-glass block w-full p-3.5 text-left transition-colors hover:border-primary/60 disabled:opacity-60">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{nameOf(template)}</span>
                  {busy === template.id ? <Loader2 size={14} className="animate-spin text-primary" /> : <span className="text-[10px] tabular-nums text-muted-foreground">{branches.length} · {branches.reduce((sum, branch) => sum + (branch.children?.length ?? 0), 0)}</span>}
                </span>
                <span className="mt-2 flex flex-wrap gap-1">
                  {branches.slice(0, 6).map((branch, index) => (
                    <span key={index} className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: `hsl(${SWATCH[BRANCH_COLORS[index % BRANCH_COLORS.length]]})` }} />{branch.title}
                    </span>
                  ))}
                  {branches.length > 6 && <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">+{branches.length - 6}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
