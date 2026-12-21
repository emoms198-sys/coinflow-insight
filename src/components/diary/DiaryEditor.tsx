import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "framer-motion";
import { ArrowLeft, Check, Feather, ImagePlus, Loader2, Maximize2, Minimize2, Network, Trash2, X } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useFinance, type DiaryEntry, type DiaryPatch } from "@/contexts/FinanceContext";
import { useSignedUrl } from "@/hooks/useSignedUrl";
import { MOODS, isDraftEmpty } from "@/lib/diary/entries";
import { PhotoViewer } from "@/components/PhotoViewer";
import { toast } from "sonner";

type Draft = Required<DiaryPatch>;
type Section = "gratitude" | "summary" | "lessons" | "photos";

const EMPTY: Draft = { text: "", title: "", mood: "", gratitude: "", summary: "", lessons: "", photos: [] };
const MAX_PHOTOS = 12;

function AutoTextarea({ value, onChange, placeholder, label, className, minRows = 2, autoFocus }: { value: string; onChange: (value: string) => void; placeholder: string; label: string; className?: string; minRows?: number; autoFocus?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = ref.current;
    if (!field) return;
    field.style.height = "auto";
    field.style.height = `${field.scrollHeight}px`;
  }, [value]);
  return <textarea ref={ref} rows={minRows} value={value} autoFocus={autoFocus} aria-label={label} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className={`diary-field ${className ?? ""}`} />;
}

function DiaryPhoto({ path, onOpen, onRemove }: { path: string; onOpen: (url: string) => void; onRemove: () => void }) {
  const url = useSignedUrl("diary-photos", path);
  return (
    <div className="relative aspect-square overflow-hidden rounded-xl border border-paper-line" data-testid="diary-photo">
      {url ? <button type="button" onClick={() => onOpen(url)} aria-label="Открыть фотографию" className="block h-full w-full"><img src={url} alt="" className="h-full w-full object-cover" /></button> : <div className="h-full w-full animate-pulse bg-paper-ink/5" />}
      <button type="button" onClick={onRemove} aria-label="Удалить фотографию" className="photo-glass absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full"><X size={13} /></button>
    </div>
  );
}

interface Props {
  /** The entry being read or edited; null starts a new one, saved on the first written character. */
  entry: DiaryEntry | null;
  onClose: () => void;
  onOpenMindMap: (id: string, text: string) => void;
}

/** One diary page. Everything written is saved by itself; nothing but the main text is required. */
export function DiaryEditor({ entry, onClose, onOpenMindMap }: Props) {
  const { t, language, addDiaryEntry, saveDiaryEntry, removeDiaryEntry } = useFinance();
  const [draft, setDraft] = useState<Draft>(() => entry ? { text: entry.text, title: entry.title, mood: entry.mood, gratitude: entry.gratitude, summary: entry.summary, lessons: entry.lessons, photos: entry.photos } : EMPTY);
  const [open, setOpen] = useState<Record<Section, boolean>>(() => ({ gratitude: !!entry?.gratitude, summary: !!entry?.summary, lessons: !!entry?.lessons, photos: !!entry?.photos.length }));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [focus, setFocus] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const entryId = useRef<string | null>(entry?.id ?? null);
  const saved = useRef<Draft>(draft);
  const latest = useRef(draft);
  latest.current = draft;
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const timer = useRef<number | null>(null);
  const createdAt = useRef(entry ? new Date(entry.date) : new Date());
  const fileInput = useRef<HTMLInputElement>(null);

  /** Writes whatever differs from the last saved state; saves run one after another. */
  const flush = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const current = latest.current;
      if (!entryId.current) {
        if (isDraftEmpty(current)) return;
        setStatus("saving");
        const { text, ...extra } = current;
        const created = await addDiaryEntry(text, "note", extra);
        if (!created) { setStatus("error"); return; }
        entryId.current = created.id; saved.current = current; setStatus("saved");
        return;
      }
      const patch: DiaryPatch = {};
      for (const key of Object.keys(current) as (keyof Draft)[]) {
        if (JSON.stringify(current[key]) !== JSON.stringify(saved.current[key])) (patch as Record<string, unknown>)[key] = current[key];
      }
      if (!Object.keys(patch).length) return;
      setStatus("saving");
      const ok = await saveDiaryEntry(entryId.current, patch);
      if (ok) { saved.current = current; setStatus("saved"); } else setStatus("error");
    });
    return queue.current;
  }, [addDiaryEntry, saveDiaryEntry]);

  const change = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 700);
  };

  // Leaving the page or hiding the app must not lose the last words.
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { document.removeEventListener("visibilitychange", onHide); if (timer.current) window.clearTimeout(timer.current); flush(); };
  }, [flush]);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, []);

  const close = async () => {
    if (timer.current) window.clearTimeout(timer.current);
    await flush();
    onClose();
  };

  const addPhotos = async (files: File[]) => {
    const room = MAX_PHOTOS - latest.current.photos.length;
    const images = files.filter((file) => file.type.startsWith("image/") && file.size <= 10 * 1024 * 1024).slice(0, room);
    if (!images.length) { toast.error(t("Выберите изображения до 10 МБ", "Choose images up to 10 MB")); return; }
    setUploading(true);
    if (!entryId.current) {
      const { text, ...extra } = latest.current;
      const created = await addDiaryEntry(text, "note", extra);
      if (!created) { setUploading(false); setStatus("error"); return; }
      entryId.current = created.id; saved.current = latest.current;
    }
    const { data: { user } } = await supabase.auth.getUser();
    const added: string[] = [];
    for (const file of images) {
      const path = `${user?.id}/${entryId.current}/${crypto.randomUUID()}.${file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg"}`;
      const { error } = await supabase.storage.from("diary-photos").upload(path, file, { contentType: file.type });
      if (!error) added.push(path);
    }
    setUploading(false);
    if (added.length < images.length) toast.error(t("Часть фотографий не загрузилась", "Some photos failed to upload"));
    if (added.length) change({ photos: [...latest.current.photos, ...added] });
  };

  const removePhoto = async (path: string) => {
    change({ photos: latest.current.photos.filter((item) => item !== path) });
    await supabase.storage.from("diary-photos").remove([path]);
  };

  const remove = async () => {
    setConfirmDelete(false);
    if (timer.current) window.clearTimeout(timer.current);
    await queue.current;
    if (entryId.current) {
      if (latest.current.photos.length) await supabase.storage.from("diary-photos").remove(latest.current.photos);
      removeDiaryEntry(entryId.current);
    }
    // Nothing is left to save once the page is torn out.
    latest.current = saved.current = EMPTY; entryId.current = null;
    onClose();
  };

  const locale = language === "ru" ? "ru-RU" : "en-US";
  const sections: { id: Exclude<Section, "photos">; ru: string; en: string; hintRu: string; hintEn: string }[] = [
    { id: "gratitude", ru: "Благодарности", en: "Gratitude", hintRu: "За что я благодарен сегодня…", hintEn: "What I am grateful for today…" },
    { id: "summary", ru: "Итоги дня", en: "Day summary", hintRu: "Что сегодня получилось…", hintEn: "What went well today…" },
    { id: "lessons", ru: "Уроки", en: "Lessons", hintRu: "Что я понял и возьму с собой…", hintEn: "What I learned and will keep…" },
  ];

  return createPortal(
    <motion.div
      className="fixed inset-0 z-50 bg-photo/70" style={{ perspective: 1400 }}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }}
    >
      <motion.article
        data-testid="diary-editor" data-focus={focus}
        className="diary-paper mx-auto flex h-full w-full max-w-md origin-left flex-col shadow-2xl"
        initial={{ opacity: 0, rotateY: -22, x: -24 }} animate={{ opacity: 1, rotateY: 0, x: 0 }} exit={{ opacity: 0, rotateY: -18, x: -24 }}
        transition={{ duration: 0.45, ease: [0.22, 0.8, 0.26, 1] }}
      >
        <header className={`flex shrink-0 items-center gap-2 px-4 pb-2 transition-opacity duration-300 ${focus ? "opacity-40 focus-within:opacity-100 hover:opacity-100" : ""}`} style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 1rem)" }}>
          <button type="button" onClick={close} aria-label={t("Закрыть запись", "Close entry")} className="grid h-10 w-10 place-items-center rounded-full text-paper-muted hover:text-paper-ink"><ArrowLeft size={20} /></button>
          <p className="min-w-0 flex-1 truncate text-center text-[11px] uppercase tracking-[0.2em] text-paper-muted" data-testid="diary-save-status" aria-live="polite">
            {status === "saving" && <span className="inline-flex items-center gap-1.5"><Loader2 size={11} className="animate-spin" />{t("Сохраняю", "Saving")}</span>}
            {status === "saved" && <span className="inline-flex items-center gap-1.5"><Check size={11} />{t("Сохранено", "Saved")}</span>}
            {status === "error" && <button type="button" onClick={() => flush()} className="text-destructive">{t("Не сохранено · повторить", "Not saved · retry")}</button>}
          </p>
          <button type="button" onClick={() => setFocus((value) => !value)} aria-pressed={focus} aria-label={t("Режим без отвлечений", "Focus mode")} className="grid h-10 w-10 place-items-center rounded-full text-paper-muted hover:text-paper-ink">{focus ? <Minimize2 size={18} /> : <Maximize2 size={18} />}</button>
          {!focus && entryId.current && <button type="button" onClick={() => setConfirmDelete(true)} aria-label={t("Удалить запись", "Delete entry")} className="grid h-10 w-10 place-items-center rounded-full text-paper-muted hover:text-destructive"><Trash2 size={18} /></button>}
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-16">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.5 }}>
            <p className="font-display text-lg italic text-paper-glow" data-testid="diary-date">
              {createdAt.current.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}
              <span className="text-paper-muted"> · {createdAt.current.toLocaleDateString(locale, { weekday: "long" })}, {createdAt.current.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}</span>
            </p>
            <input
              value={draft.title} maxLength={200} onChange={(event) => change({ title: event.target.value })}
              placeholder={t("Заголовок", "Title")} aria-label={t("Заголовок записи", "Entry title")}
              className="diary-field mt-2 font-display text-[2rem] font-semibold leading-tight"
            />

            {!focus && (
              <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={t("Настроение дня", "Mood of the day")}>
                {MOODS.map((mood) => (
                  <button key={mood.id} type="button" className="diary-chip" aria-pressed={draft.mood === mood.id} onClick={() => change({ mood: draft.mood === mood.id ? "" : mood.id })}>{mood[language]}</button>
                ))}
              </div>
            )}

            <div className="diary-rule mt-5 pt-5">
              <AutoTextarea
                value={draft.text} onChange={(text) => change({ text })} minRows={focus ? 14 : 8} autoFocus={!entry}
                label={t("Личные мысли", "Personal thoughts")} placeholder={t("Напишите, о чём вы думаете…", "Write what is on your mind…")}
                className={`font-diary leading-[1.9] ${focus ? "text-[1.15rem]" : "text-[1.05rem]"}`}
              />
            </div>

            {!focus && sections.filter((section) => open[section.id]).map((section) => (
              <motion.section key={section.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="diary-rule mt-5 pt-4">
                <h2 className="text-[11px] uppercase tracking-[0.2em] text-paper-muted">{section[language]}</h2>
                <AutoTextarea value={draft[section.id]} onChange={(value) => change({ [section.id]: value })} label={section[language]} placeholder={language === "ru" ? section.hintRu : section.hintEn} className="mt-2 font-diary text-base leading-[1.8]" />
              </motion.section>
            ))}

            {!focus && open.photos && (
              <motion.section initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="diary-rule mt-5 pt-4">
                <h2 className="text-[11px] uppercase tracking-[0.2em] text-paper-muted">{t("Фотографии", "Photos")}</h2>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {draft.photos.map((path) => <DiaryPhoto key={path} path={path} onOpen={setViewer} onRemove={() => removePhoto(path)} />)}
                  {draft.photos.length < MAX_PHOTOS && (
                    <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className="grid aspect-square place-items-center rounded-xl border border-dashed border-paper-line text-paper-muted hover:text-paper-ink" aria-label={t("Добавить фотографию", "Add a photo")}>
                      {uploading ? <Loader2 size={20} className="animate-spin" /> : <ImagePlus size={20} />}
                    </button>
                  )}
                </div>
                <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" aria-label={t("Фотографии записи", "Entry photos")} onChange={(event) => { addPhotos(Array.from(event.target.files || [])); event.target.value = ""; }} />
              </motion.section>
            )}

            {!focus && (
              <div className="mt-8 flex flex-wrap gap-1.5" data-testid="diary-add-sections">
                {sections.filter((section) => !open[section.id]).map((section) => (
                  <button key={section.id} type="button" className="diary-chip" onClick={() => setOpen((current) => ({ ...current, [section.id]: true }))}>+ {section[language]}</button>
                ))}
                {!open.photos && <button type="button" className="diary-chip" onClick={() => setOpen((current) => ({ ...current, photos: true }))}>+ {t("Фотографии", "Photos")}</button>}
                <button type="button" className="diary-chip" onClick={async () => { await flush(); if (entryId.current) onOpenMindMap(entryId.current, latest.current.title || latest.current.text); else toast.info(t("Сначала напишите хотя бы строку", "Write at least a line first")); }}>
                  <Network size={13} />{t("Майнд-карта", "Mind map")}
                </button>
              </div>
            )}

            {isDraftEmpty(draft) && !focus && (
              <p className="mt-10 flex items-center justify-center gap-2 text-xs text-paper-muted"><Feather size={13} />{t("Запись сохранится сама, как только вы начнёте писать", "The entry saves itself once you start writing")}</p>
            )}
          </motion.div>
        </div>
      </motion.article>

      <PhotoViewer src={viewer} alt={t("Фотография из дневника", "Diary photo")} onClose={() => setViewer(null)} />
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{t("Удалить запись?", "Delete this entry?")}</AlertDialogTitle><AlertDialogDescription>{t("Текст и фотографии будут удалены без возможности восстановления.", "The text and photos will be removed permanently.")}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>{t("Отмена", "Cancel")}</AlertDialogCancel><AlertDialogAction onClick={remove}>{t("Удалить", "Delete")}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>,
    document.body,
  );
}
