import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { WORD_BANK } from "@/components/EnglishWords";
import { localDateToKey } from "@/lib/progress/period";
import type { RawHabit } from "@/lib/progress/stats";
import { countLevelLearned, evaluateAchievements, type AchievementInput } from "@/lib/profile/achievements";
import { buildProfileStats } from "@/lib/profile/stats";

export interface MyProfile {
  id: string;
  email: string | null;
  createdAt: string | null;
  username: string | null;
  fullName: string | null;
  bio: string;
  avatarPath: string | null;
  coverId: string | null;
}

export const MY_PROFILE_KEY = ["my-profile"];
export const PROFILE_EXTRAS_KEY = ["profile-extras"];
export const ACHIEVEMENTS_KEY = ["user-achievements"];

async function currentUser() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.user) throw new Error("not_signed_in");
  return session.user;
}

/** The signed-in user's own profile row together with the account's e-mail and registration date. */
export function useMyProfile() {
  const queryClient = useQueryClient();
  const query = useQuery<MyProfile>({
    queryKey: MY_PROFILE_KEY,
    staleTime: 60_000,
    queryFn: async () => {
      const user = await currentUser();
      const { data, error } = await supabase
        .from("profiles")
        .select("username,full_name,bio,avatar_url,cover_id")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      const meta = (user.user_metadata ?? {}) as Record<string, any>;
      return {
        id: user.id,
        email: user.email ?? null,
        createdAt: user.created_at ?? null,
        username: data?.username ?? null,
        fullName: data?.full_name || meta.full_name || meta.name || null,
        bio: data?.bio ?? "",
        avatarPath: data?.avatar_url ?? null,
        coverId: data?.cover_id ?? null,
      };
    },
  });

  /** Saves the given fields on the user's own profile and returns an error text on failure. */
  const save = async (patch: { username?: string | null; full_name?: string; bio?: string; avatar_url?: string | null; cover_id?: string }) => {
    const profile = query.data;
    if (!profile) return { error: "not_loaded", code: null as string | null };
    const { error } = await supabase.from("profiles").upsert({ id: profile.id, ...patch }, { onConflict: "id" });
    if (error) return { error: error.message, code: error.code ?? null };
    queryClient.setQueryData<MyProfile>(MY_PROFILE_KEY, (prev) => prev && ({
      ...prev,
      ...("username" in patch ? { username: patch.username ?? null } : {}),
      ...("full_name" in patch ? { fullName: patch.full_name ?? null } : {}),
      ...("bio" in patch ? { bio: patch.bio ?? "" } : {}),
      ...("avatar_url" in patch ? { avatarPath: patch.avatar_url ?? null } : {}),
      ...("cover_id" in patch ? { coverId: patch.cover_id ?? null } : {}),
    }));
    return { error: null, code: null };
  };

  return { ...query, save };
}

export interface ProfileExtras {
  rawHabits: RawHabit[];
  lessons: { completed: boolean; completed_at: string | null; level: string; created_at: string; day_number: number; title: string }[];
  mindMaps: number;
}

/** Records the main app state does not hold: habit creation dates, English lessons and mind maps. */
export function useProfileExtras() {
  return useQuery<ProfileExtras>({
    queryKey: PROFILE_EXTRAS_KEY,
    queryFn: async () => {
      const user = await currentUser();
      const [habits, lessons, maps] = await Promise.all([
        supabase.from("habits").select("id,schedule_type,weekdays,month_days,show_date,completed_dates,created_at").eq("user_id", user.id),
        supabase.from("english_daily_lessons").select("completed,completed_at,level,created_at,day_number,title").eq("user_id", user.id),
        supabase.from("mind_map_nodes").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("is_root", true),
      ]);
      const failed = [habits, lessons, maps].find((r) => r.error);
      if (failed?.error) throw failed.error;
      return {
        rawHabits: (habits.data ?? []) as RawHabit[],
        lessons: (lessons.data ?? []) as ProfileExtras["lessons"],
        mindMaps: maps.count ?? 0,
      };
    },
  });
}

export interface StoredAchievement { achievement_id: string; unlocked_at: string }

/** Awards already saved for the user. */
export function useStoredAchievements() {
  return useQuery<StoredAchievement[]>({
    queryKey: ACHIEVEMENTS_KEY,
    queryFn: async () => {
      const user = await currentUser();
      const { data, error } = await supabase.from("user_achievements").select("achievement_id,unlocked_at").eq("user_id", user.id);
      if (error) throw error;
      return data ?? [];
    },
  });
}

const LEVELS = [1, 2, 3, 4, 5, 6];
const LEVEL_TOTALS = LEVELS.map((l) => WORD_BANK.filter((w) => w.level === l).length);

/** Everything the profile shows, computed from the user's real records. */
export function useProfileProgress() {
  const { transactions, debts, goals, habits, diaryEntries, learnedWords, dataLoaded, dataError, reloadData } = useFinance();
  const extras = useProfileExtras();

  const words = useMemo(() => learnedWords.filter((w) => !w.startsWith("exam:")), [learnedWords]);

  const achievementInput = useMemo<AchievementInput>(() => {
    // Counted per level like the English screen does: a word listed in two levels counts in both.
    const learned = new Set(words);
    const levelLearned = countLevelLearned(WORD_BANK, learned);
    return {
      habits, transactions, debts, goals, diary: diaryEntries,
      wordsLearned: new Set(words).size,
      levelLearned,
      levelTotals: LEVEL_TOTALS,
      mindMaps: extras.data?.mindMaps ?? 0,
    };
  }, [habits, transactions, debts, goals, diaryEntries, words, extras.data?.mindMaps]);

  const progress = useMemo(() => evaluateAchievements(achievementInput), [achievementInput]);

  const stats = useMemo(() => buildProfileStats({
    today: localDateToKey(new Date()),
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    transactions, debts, goals, diary: diaryEntries,
    rawHabits: extras.data?.rawHabits ?? [],
    lessons: extras.data?.lessons ?? [],
    wordsLearned: achievementInput.wordsLearned,
    wordsTotal: WORD_BANK.length,
    levelLearned: achievementInput.levelLearned,
    levelTotals: LEVEL_TOTALS,
    mindMaps: extras.data?.mindMaps ?? 0,
  }), [transactions, debts, goals, diaryEntries, extras.data, achievementInput.wordsLearned, achievementInput.levelLearned]);

  return {
    progress,
    stats,
    /** False until every source has been read, so nothing is shown or awarded from partial data. */
    ready: dataLoaded && extras.isSuccess,
    error: extras.isError || dataError,
    refetch: () => { if (dataError) reloadData(); if (extras.isError) extras.refetch(); },
  };
}
