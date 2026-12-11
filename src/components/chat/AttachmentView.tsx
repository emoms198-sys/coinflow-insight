import { useEffect, useState } from "react";
import { Download, FileText } from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { MessageAttachment } from "@/lib/chat/types";
import { formatFileSize } from "@/lib/chat/utils";

export function AttachmentView({ attachment }: { attachment: MessageAttachment }) {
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
  if (!url) return <div className="h-20 w-48 rounded-lg bg-secondary animate-pulse" />;
  if (attachment.mime_type.startsWith("image/")) return <>
    <button onClick={() => setPreview(true)} className="block max-w-full"><img src={url} alt={attachment.file_name} className="max-h-72 max-w-full rounded-xl object-cover" loading="lazy" /></button>
    <Dialog open={preview} onOpenChange={setPreview}><DialogContent className="max-w-4xl p-2"><img src={url} alt={attachment.file_name} className="max-h-[85vh] w-full object-contain rounded-lg" /></DialogContent></Dialog>
  </>;
  if (attachment.mime_type.startsWith("video/")) return <video src={url} controls className="max-h-80 max-w-full rounded-xl" preload="metadata" />;
  if (attachment.mime_type.startsWith("audio/")) return <div className="min-w-52"><p className="text-xs mb-2 truncate">{attachment.file_name}</p><audio src={url} controls className="w-full" preload="metadata" /></div>;
  return <a href={url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-xl bg-background/20 p-3 min-w-52 hover:bg-background/30 transition-colors"><FileText size={24} className="shrink-0" /><span className="min-w-0 flex-1"><span className="block text-sm truncate">{attachment.file_name}</span><span className="text-xs opacity-70">{formatFileSize(attachment.file_size)}</span></span><Download size={17} /></a>;
}
