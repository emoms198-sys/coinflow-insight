import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Pencil, Play } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { formatDuration } from "@/lib/ai/voice";
import type { VoiceMeta } from "@/lib/ai/agent";

/** A sent voice message: replay the recording and read or correct its transcript. */
export function VoiceBubble({ voice, text, onEdit }: { voice: VoiceMeta; text: string; onEdit?: () => void }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "error">("idle");
  const [progress, setProgress] = useState(0);

  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);

  const toggle = async () => {
    if (state === "playing") { audio.current?.pause(); setState("idle"); return; }
    if (!audio.current) {
      setState("loading");
      const { data, error } = await supabase.storage.from("ai-voice").createSignedUrl(voice.path, 600);
      if (error || !data?.signedUrl) { setState("error"); return; }
      const element = new Audio(data.signedUrl);
      element.ontimeupdate = () => setProgress(element.duration ? element.currentTime / element.duration : 0);
      element.onended = () => { setState("idle"); setProgress(0); };
      element.onerror = () => setState("error");
      audio.current = element;
    }
    try { await audio.current.play(); setState("playing"); } catch { setState("error"); }
  };

  return (
    <div data-testid="ai-voice-bubble" className="min-w-[200px]">
      <div className="flex items-center gap-2.5">
        <button type="button" onClick={toggle} aria-label={state === "playing" ? "Пауза" : "Прослушать голосовое сообщение"} className="shrink-0 w-9 h-9 rounded-full bg-primary-foreground/20 flex items-center justify-center">
          {state === "loading" ? <Loader2 size={16} className="animate-spin" /> : state === "playing" ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <div className="flex-1 min-w-0">
          <div className="h-1 rounded-full bg-primary-foreground/25 overflow-hidden"><div className="h-full bg-primary-foreground" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
          <p className="mt-1 text-[11px] opacity-80">{state === "error" ? "Запись недоступна" : `Голосовое · ${formatDuration(voice.duration)}`}</p>
        </div>
      </div>
      <div className="mt-2 pt-2 border-t border-primary-foreground/20 flex items-start gap-2">
        <p className="flex-1 min-w-0 text-sm whitespace-pre-wrap break-words">{text}</p>
        {onEdit && <button type="button" onClick={onEdit} aria-label="Исправить расшифровку" className="shrink-0 opacity-80 hover:opacity-100 p-1"><Pencil size={14} /></button>}
      </div>
    </div>
  );
}
