import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { MessageAttachment } from "@/lib/chat/types";
import { formatFileSize } from "@/lib/chat/utils";
import { PhotoViewer } from "@/components/PhotoViewer";

export function AttachmentView({ attachment, compact }: { attachment: MessageAttachment; compact?: boolean }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState(false);
  const [preview, setPreview] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.storage.from(attachment.bucket_id).createSignedUrl(attachment.storage_path, 3600).then(({ data, error: signError }) => {
      if (!active) return;
      if (signError) setError(true); else setUrl(data.signedUrl);
    });
    return () => { active = false; };
  }, [attachment.bucket_id, attachment.storage_path]);

  if (error) return <div className="text-xs text-destructive">Не удалось открыть {attachment.file_name}</div>;
  if (!url) return <div className={`${compact ? "aspect-square w-full" : "h-20 w-48"} rounded-lg bg-secondary animate-pulse`} />;
  if (attachment.mime_type.startsWith("image/")) return <>
    <button type="button" onClick={() => setPreview(true)} className="block max-w-full" aria-label={`Открыть фото ${attachment.file_name}`}>
      <img src={url} alt={attachment.file_name} className={compact ? "aspect-square w-full rounded-lg object-cover" : "max-h-80 max-w-full rounded-xl object-cover"} loading="lazy" />
    </button>
    <PhotoViewer src={preview ? url : null} alt={attachment.file_name} onClose={() => setPreview(false)} />
  </>;
  if (attachment.mime_type.startsWith("video/")) return <video src={url} controls className={compact ? "aspect-square w-full rounded-lg object-cover" : "max-h-80 max-w-full rounded-xl"} preload="metadata" />;
  if (attachment.mime_type.startsWith("audio/")) return <div className="min-w-52"><p className="text-xs mb-2 truncate">{attachment.file_name}</p><audio src={url} controls className="w-full" preload="metadata" /></div>;
  return <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl bg-background/20 p-3 min-w-52 hover:bg-background/30 transition-colors"><FileText size={24} className="shrink-0" /><span className="min-w-0 flex-1"><span className="block text-sm truncate">{attachment.file_name}</span><span className="text-xs opacity-70">{formatFileSize(attachment.file_size)}</span></span><Download size={17} /></a>;
}
