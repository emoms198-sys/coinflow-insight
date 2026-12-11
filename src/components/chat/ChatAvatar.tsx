import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";

export function ChatAvatar({ path, name, className, fallbackClassName }: { path?: string | null; name: string; className?: string; fallbackClassName?: string }) {
  const [url, setUrl] = useState<string | undefined>(path?.startsWith("http") ? path : undefined);
  useEffect(() => {
    let active = true;
    if (!path) { setUrl(undefined); return; }
    if (path.startsWith("http")) { setUrl(path); return; }
    supabase.storage.from("chat-avatars").createSignedUrl(path, 3600).then(({ data }) => { if (active) setUrl(data?.signedUrl); });
    return () => { active = false; };
  }, [path]);
  return <Avatar className={className}><AvatarImage src={url} /><AvatarFallback className={fallbackClassName}>{name.trim().slice(0, 1).toUpperCase() || "C"}</AvatarFallback></Avatar>;
}
