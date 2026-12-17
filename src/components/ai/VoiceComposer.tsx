import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, RefreshCw, Send, Square, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { AgentError, formatRetry, transcribeOnServer, type VoiceMeta } from "@/lib/ai/agent";
import { chooseTranscription, extensionForMime, formatDuration, getSpeechRecognition, microphoneErrorMessage, pickRecordingMime, type TranscriptionMethod } from "@/lib/ai/voice";

interface Props {
  userId: string;
  language: "ru" | "en";
  serverAllowed: boolean;
  onCancel: () => void;
  onSend: (text: string, voice: VoiceMeta) => void;
}

const BARS = 36;

/**
 * Full voice cycle: record with a live wave and timer, stop or cancel, listen back,
 * read and correct the transcript, then send. Recognition is free in the browser when the device
 * supports it and falls back to the server only when that produced nothing.
 */
export function VoiceComposer({ userId, language, serverAllowed, onCancel, onSend }: Props) {
  const [phase, setPhase] = useState<"starting" | "recording" | "review" | "error">("starting");
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState<number[]>(() => Array(BARS).fill(0.05));
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [method, setMethod] = useState<TranscriptionMethod>("manual");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"transcribing" | "uploading" | null>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");

  const stream = useRef<MediaStream | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const recognition = useRef<any>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const frame = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const startedAt = useRef(0);
  const finalText = useRef("");
  const blob = useRef<Blob | null>(null);
  const duration = useRef(0);
  const uploadedPath = useRef<string | null>(null);
  const cancelled = useRef(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const playerUrl = useRef<string | null>(null);

  const releaseDevices = () => {
    if (frame.current) cancelAnimationFrame(frame.current);
    if (timer.current) window.clearInterval(timer.current);
    try { recognition.current?.stop(); } catch { /* already stopped */ }
    stream.current?.getTracks().forEach((track) => track.stop());
    audioContext.current?.close().catch(() => undefined);
    stream.current = null; audioContext.current = null; frame.current = null; timer.current = null;
  };

  const upload = async (): Promise<string> => {
    if (uploadedPath.current) return uploadedPath.current;
    const data = blob.current!;
    const path = `${userId}/${crypto.randomUUID()}.${extensionForMime(data.type)}`;
    const { error: uploadError } = await supabase.storage.from("ai-voice").upload(path, data, { contentType: data.type.split(";")[0] || "audio/webm" });
    if (uploadError) throw new Error("Не удалось сохранить запись. Проверь интернет и попробуй снова.");
    uploadedPath.current = path;
    return path;
  };

  const transcribeServer = async () => {
    setBusy("transcribing"); setNotice("");
    try {
      const path = await upload();
      const result = await transcribeOnServer(path, Math.max(0.3, duration.current), language);
      if (result.text) { setText(result.text); setMethod("server"); }
      else { setMethod("manual"); setNotice("Речь не распознана. Введи текст вручную или запиши ещё раз."); }
    } catch (e) {
      setMethod("manual");
      setNotice(e instanceof AgentError && e.retryAt ? `${e.message.split(" Можно продолжить")[0]} Доступно ${formatRetry(e.retryAt)}. Введи текст вручную.` : e instanceof Error ? e.message : "Не удалось расшифровать запись. Введи текст вручную.");
    } finally { setBusy(null); }
  };

  const finish = () => {
    releaseDevices();
    const chunksBlob = blob.current;
    if (cancelled.current || !chunksBlob) return;
    if (chunksBlob.size < 1024 || duration.current < 0.5) { setError("Запись слишком короткая. Удерживать не нужно — нажми микрофон, скажи фразу и нажми «Стоп»."); setPhase("error"); return; }
    const spoken = finalText.current.trim();
    const chosen = chooseTranscription({ browserText: spoken, serverAllowed, online: navigator.onLine });
    setText(spoken); setInterim(""); setMethod(chosen); setPhase("review");
    if (chosen === "server") void transcribeServer();
    else if (chosen === "manual") setNotice(navigator.onLine ? "Автоматическое распознавание на этом устройстве недоступно. Введи текст сообщения — запись сохранится вместе с ним." : "Нет интернета: расшифровка недоступна. Введи текст вручную и отправь, когда связь появится.");
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { setError("Это устройство не поддерживает запись голоса в приложении."); setPhase("error"); return; }
      try {
        const media = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
        if (!alive) { media.getTracks().forEach((t) => t.stop()); return; }
        stream.current = media;
        const mime = pickRecordingMime((m) => MediaRecorder.isTypeSupported(m));
        const mediaRecorder = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
        const chunks: BlobPart[] = [];
        mediaRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        mediaRecorder.onstop = () => {
          duration.current = (Date.now() - startedAt.current) / 1000;
          blob.current = new Blob(chunks, { type: mediaRecorder.mimeType || mime || "audio/webm" });
          finish();
        };
        mediaRecorder.onerror = () => { releaseDevices(); setError("Запись прервалась. Попробуй ещё раз."); setPhase("error"); };
        recorder.current = mediaRecorder;

        const Context = window.AudioContext || (window as any).webkitAudioContext;
        if (Context) {
          const context: AudioContext = new Context();
          audioContext.current = context;
          const analyser = context.createAnalyser();
          analyser.fftSize = 256;
          context.createMediaStreamSource(media).connect(analyser);
          const data = new Uint8Array(analyser.frequencyBinCount);
          let last = 0;
          const tick = (now: number) => {
            frame.current = requestAnimationFrame(tick);
            if (now - last < 70) return;
            last = now;
            analyser.getByteTimeDomainData(data);
            let peak = 0;
            for (const value of data) peak = Math.max(peak, Math.abs(value - 128) / 128);
            setLevels((current) => [...current.slice(1), Math.max(0.05, Math.min(1, peak * 1.8))]);
          };
          frame.current = requestAnimationFrame(tick);
        }

        const Recognition = getSpeechRecognition();
        if (Recognition) {
          try {
            const instance = new Recognition();
            instance.lang = language === "en" ? "en-US" : "ru-RU";
            instance.continuous = true;
            instance.interimResults = true;
            instance.onresult = (event: any) => {
              let pending = "";
              for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i];
                if (result.isFinal) finalText.current += `${result[0].transcript.trim()} `;
                else pending += result[0].transcript;
              }
              setInterim(pending);
            };
            instance.onerror = () => undefined;
            // Browsers end continuous recognition after a pause; keep it alive for long messages.
            instance.onend = () => { if (recorder.current?.state === "recording") { try { instance.start(); } catch { /* cannot restart */ } } };
            instance.start();
            recognition.current = instance;
          } catch { recognition.current = null; }
        }

        startedAt.current = Date.now();
        mediaRecorder.start(1000);
        timer.current = window.setInterval(() => setSeconds((Date.now() - startedAt.current) / 1000), 250);
        setPhase("recording");
      } catch (e) {
        if (!alive) return;
        setError(microphoneErrorMessage(e));
        setPhase("error");
      }
    })();
    return () => {
      alive = false; cancelled.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      releaseDevices();
      player.current?.pause();
      if (playerUrl.current) URL.revokeObjectURL(playerUrl.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stop = () => {
    try { recognition.current?.stop(); } catch { /* already stopped */ }
    // Give the recogniser a moment to deliver its last final phrase before the recording closes.
    window.setTimeout(() => { if (recorder.current?.state === "recording") recorder.current.stop(); }, 350);
  };

  const discard = async () => {
    cancelled.current = true;
    if (recorder.current?.state === "recording") recorder.current.stop();
    releaseDevices();
    player.current?.pause();
    if (uploadedPath.current) await supabase.storage.from("ai-voice").remove([uploadedPath.current]);
    onCancel();
  };

  const togglePlay = async () => {
    if (!blob.current) return;
    if (!player.current) {
      playerUrl.current = URL.createObjectURL(blob.current);
      player.current = new Audio(playerUrl.current);
      player.current.onended = () => setPlaying(false);
    }
    if (playing) { player.current.pause(); setPlaying(false); }
    else { try { await player.current.play(); setPlaying(true); } catch { setPlaying(false); } }
  };

  const send = async () => {
    const message = text.trim();
    if (!message) { setNotice("Добавь текст сообщения: без него ассистент не поймёт поручение."); return; }
    if (!navigator.onLine) { setNotice("Нет интернета. Сообщение сохранено здесь — отправь, когда связь появится."); return; }
    setBusy("uploading"); setNotice("");
    try {
      const path = await upload();
      player.current?.pause();
      onSend(message, { path, duration: Math.round(duration.current * 10) / 10, method });
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Не удалось отправить запись.");
      setBusy(null);
    }
  };

  if (phase === "error") {
    return (
      <div data-testid="ai-voice-error" role="alert" className="flex items-center gap-3">
        <p className="flex-1 text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" onClick={onCancel}>Закрыть</Button>
      </div>
    );
  }

  if (phase !== "review") {
    return (
      <div data-testid="ai-voice-recording" className="flex items-center gap-2">
        <Button variant="ghost" size="icon" onClick={discard} aria-label="Отменить запись" className="shrink-0 rounded-full text-destructive"><Trash2 size={18} /></Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-destructive animate-pulse shrink-0" />
            <span className="text-sm tabular-nums text-foreground shrink-0" aria-live="off">{phase === "starting" ? "…" : formatDuration(seconds)}</span>
            <div className="flex-1 h-8 flex items-center gap-[2px] overflow-hidden" aria-hidden="true">
              {levels.map((level, index) => <span key={index} className="flex-1 min-w-[2px] rounded-full bg-primary transition-[height] duration-75" style={{ height: `${Math.round(level * 100)}%` }} />)}
            </div>
          </div>
          {(interim || finalText.current) && <p className="mt-1 text-xs text-muted-foreground truncate">{`${finalText.current}${interim}`.length > 60 ? `…${`${finalText.current}${interim}`.slice(-60)}` : `${finalText.current}${interim}`}</p>}
        </div>
        <Button size="icon" onClick={stop} disabled={phase === "starting"} aria-label="Остановить запись" className="shrink-0 rounded-full"><Square size={16} /></Button>
      </div>
    );
  }

  return (
    <div data-testid="ai-voice-review" className="space-y-2">
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="icon" onClick={togglePlay} aria-label={playing ? "Пауза" : "Прослушать запись"} className="shrink-0 rounded-full">{playing ? <Pause size={16} /> : <Play size={16} />}</Button>
        <span className="text-sm text-foreground tabular-nums">{formatDuration(duration.current)}</span>
        <span className="flex-1 text-xs text-muted-foreground truncate">
          {busy === "transcribing" ? "Расшифровываю…" : method === "browser" ? "Распознано на устройстве" : method === "server" ? "Распознано на сервере" : "Текст вручную"}
        </span>
        {serverAllowed && method !== "server" && busy !== "transcribing" && (
          <Button variant="ghost" size="sm" className="h-8 shrink-0" onClick={transcribeServer} disabled={!!busy}><RefreshCw size={14} />Точнее</Button>
        )}
        <Button variant="ghost" size="icon" onClick={discard} aria-label="Удалить запись" className="shrink-0 rounded-full text-destructive"><Trash2 size={18} /></Button>
      </div>
      <div className="flex items-end gap-2">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={Math.min(5, Math.max(2, Math.ceil(text.length / 38)))}
          disabled={busy === "transcribing"}
          aria-label="Расшифровка голосового сообщения"
          placeholder={busy === "transcribing" ? "Расшифровываю запись…" : "Текст сообщения"}
          className="flex-1 min-w-0 resize-none rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
        />
        <Button size="icon" onClick={send} disabled={!!busy || !text.trim()} aria-label="Отправить голосовое сообщение" className="shrink-0 rounded-full">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">{notice || "Проверь суммы, даты и время перед отправкой — текст можно исправить."}</p>
    </div>
  );
}
