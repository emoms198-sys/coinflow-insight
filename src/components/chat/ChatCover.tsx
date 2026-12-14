import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export function ChatCover({ path, name }: { path: string | null; name: string }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let active = true;
    setUrl(undefined);
    if (!path) return;
    supabase.storage.from("chat-avatars").createSignedUrl(path, 600).then(({ data }) => {
      if (active) setUrl(data?.signedUrl);
    });
    return () => { active = false; };
  }, [path]);
  return url ? <img src={url} alt={`Обложка: ${name}`} className="w-full h-32 object-cover shrink-0" /> : null;
}