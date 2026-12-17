import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ACHIEVEMENTS_KEY, useProfileProgress, useStoredAchievements, type StoredAchievement } from "@/hooks/useProfile";
import { newlyEarned } from "@/lib/profile/achievements";
import { AchievementUnlockOverlay } from "./AchievementUnlockOverlay";

/**
 * Watches the user's records and saves each award the moment its condition is
 * met, including awards earned before this feature existed. The primary key in
 * the database guarantees an award is stored — and celebrated — only once.
 */
export function AchievementSync() {
  const queryClient = useQueryClient();
  const { progress, ready } = useProfileProgress();
  const stored = useStoredAchievements();
  const [fresh, setFresh] = useState<string[]>([]);
  const saving = useRef(false);

  useEffect(() => {
    if (!ready || !stored.data || saving.current) return;
    const ids = newlyEarned(progress, stored.data.map((row) => row.achievement_id));
    if (!ids.length) return;
    saving.current = true;
    supabase
      .from("user_achievements")
      .upsert(ids.map((achievement_id) => ({ achievement_id })), { onConflict: "user_id,achievement_id", ignoreDuplicates: true })
      .select("achievement_id,unlocked_at")
      .then(({ data, error }) => {
        if (error) {
          // Leave the lock on: retrying on every render would hammer the database. The next app open tries again.
          console.error("Не удалось сохранить награды", error.message);
          return;
        }
        const inserted = (data ?? []) as StoredAchievement[];
        queryClient.setQueryData<StoredAchievement[]>(ACHIEVEMENTS_KEY, (prev) => {
          const known = new Set((prev ?? []).map((row) => row.achievement_id));
          return [...(prev ?? []), ...inserted.filter((row) => !known.has(row.achievement_id))];
        });
        // Rows another device saved first are not returned; reload so they are not offered again.
        if (inserted.length < ids.length) queryClient.invalidateQueries({ queryKey: ACHIEVEMENTS_KEY });
        if (inserted.length) setFresh((prev) => [...prev, ...inserted.map((row) => row.achievement_id)]);
        saving.current = false;
      });
  }, [ready, progress, stored.data, queryClient]);

  return <AchievementUnlockOverlay ids={fresh} onClose={() => setFresh([])} />;
}
