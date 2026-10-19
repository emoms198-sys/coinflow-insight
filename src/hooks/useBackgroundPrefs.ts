import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { type BgPrefs, type BgMode, DEFAULT_BG_PREFS, BACKGROUND_IDS } from "@/lib/progress/backgrounds";

// Preferences live on the user's profile in the database. A small local copy is
// kept only so the right background can be shown instantly on open, and as a
// fallback until the profile can be updated.
const CACHE_KEY = "cube_progress_prefs";

interface CacheShape { uid: string; prefs: BgPrefs; pendingSync: boolean }

function readCache(): CacheShape | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as CacheShape) : null;
  } catch {
    return null;
  }
}
function writeCache(c: CacheShape) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(c)); } catch { /* ignore */ }
}

const sanitize = (p: Partial<BgPrefs>): BgPrefs => ({
  mode: (["random", "favorites", "fixed"] as BgMode[]).includes(p.mode as BgMode) ? (p.mode as BgMode) : "random",
  fixedId: p.fixedId && BACKGROUND_IDS.includes(p.fixedId) ? p.fixedId : null,
  favorites: Array.isArray(p.favorites) ? p.favorites.filter((id) => BACKGROUND_IDS.includes(id)) : [],
  displayName: p.displayName?.trim() ? p.displayName.trim().slice(0, 40) : null,
});

/** Initial prefs, available synchronously before any data loads. */
export function getCachedPrefs(): BgPrefs {
  return readCache()?.prefs ?? DEFAULT_BG_PREFS;
}

async function saveToProfile(uid: string, prefs: BgPrefs): Promise<boolean> {
  const payload = {
    bg_mode: prefs.mode,
    bg_fixed_id: prefs.fixedId,
    bg_favorites: prefs.favorites,
    display_name: prefs.displayName,
  };
  const { data, error } = await supabase.from("profiles").update(payload as any).eq("id", uid).select("id");
  if (error) return false;
  if (data && data.length) return true;
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Moscow";
  const ins = await supabase.from("profiles").insert({ id: uid, timezone: tz, ...payload } as any);
  return !ins.error;
}

export function useBackgroundPrefs(uid: string | undefined, profile: Record<string, any> | null | undefined) {
  const [prefs, setPrefs] = useState<BgPrefs>(getCachedPrefs);
  const [synced, setSynced] = useState(true);

  // Reconcile with the profile once it loads.
  useEffect(() => {
    if (!uid || profile === undefined) return;
    const cache = readCache();
    const profileHasPrefs = !!profile && "bg_mode" in profile;

    if (cache && cache.uid === uid && cache.pendingSync) {
      // Local changes not yet saved — push them now if the profile supports it.
      setPrefs(cache.prefs);
      if (profileHasPrefs) {
        saveToProfile(uid, cache.prefs).then((ok) => {
          setSynced(ok);
          if (ok) writeCache({ uid, prefs: cache.prefs, pendingSync: false });
        });
      } else {
        setSynced(false);
      }
      return;
    }

    if (profileHasPrefs) {
      const p = sanitize({
        mode: profile!.bg_mode,
        fixedId: profile!.bg_fixed_id,
        favorites: profile!.bg_favorites,
        displayName: profile!.display_name,
      });
      setPrefs(p);
      writeCache({ uid, prefs: p, pendingSync: false });
    } else if (cache && cache.uid !== uid) {
      // Different account on this device — don't leak the previous user's choice.
      setPrefs(DEFAULT_BG_PREFS);
      writeCache({ uid, prefs: DEFAULT_BG_PREFS, pendingSync: false });
    }
  }, [uid, profile]);

  const update = useCallback(
    async (patch: Partial<BgPrefs>) => {
      if (!uid) return;
      const next = sanitize({ ...prefs, ...patch });
      setPrefs(next);
      writeCache({ uid, prefs: next, pendingSync: true });
      const ok = await saveToProfile(uid, next);
      setSynced(ok);
      if (ok) writeCache({ uid, prefs: next, pendingSync: false });
    },
    [uid, prefs],
  );

  return { prefs, update, synced };
}
