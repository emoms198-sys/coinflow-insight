import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Temporary link to a private file the signed-in user is allowed to read. */
export function useSignedUrl(bucket: string, path: string | null | undefined, seconds = 3600) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setUrl(null);
    if (!path) return;
    if (path.startsWith("http")) { setUrl(path); return; }
    supabase.storage.from(bucket).createSignedUrl(path, seconds).then(({ data }) => { if (active) setUrl(data?.signedUrl ?? null); });
    return () => { active = false; };
  }, [bucket, path, seconds]);
  return url;
}
