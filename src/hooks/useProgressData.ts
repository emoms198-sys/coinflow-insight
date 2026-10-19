import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { ProgressRaw } from "@/lib/progress/stats";

export interface ProgressUser {
  id: string;
  email: string | null;
  metaName: string | null;
  avatarUrl: string | null;
}

export interface ProgressData {
  raw: ProgressRaw;
  user: ProgressUser;
  profile: Record<string, any> | null;
}

/**
 * Loads everything the progress screen needs in one parallel batch.
 * Stats for any period are then computed locally, so switching periods
 * never triggers new requests.
 */
export function useProgressData() {
  return useQuery<ProgressData>({
    queryKey: ["progress-data"],
    staleTime: 30_000,
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user) throw new Error("not_signed_in");
      const uid = user.id;

      const [tx, goals, debts, events, habits, diary, lessons, words, settings, profile] = await Promise.all([
        supabase.from("transactions").select("amount,type,currency,created_at,category").eq("user_id", uid),
        supabase.from("goals").select("*").eq("user_id", uid),
        supabase.from("debts").select("id,total_amount,amount,paid_amount,created_at").eq("user_id", uid),
        supabase.from("progress_events" as any).select("kind,ref_id,amount,created_at").eq("user_id", uid),
        supabase.from("habits").select("id,schedule_type,weekdays,month_days,show_date,completed_dates,created_at").eq("user_id", uid),
        supabase.from("diary_entries").select("*").eq("user_id", uid),
        supabase.from("english_daily_lessons").select("completed,completed_at,level,created_at").eq("user_id", uid),
        supabase.from("words").select("word,mastered,created_at").eq("user_id", uid),
        supabase.from("user_settings").select("timezone").eq("user_id", uid).maybeSingle(),
        supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      ]);

      const required = [tx, goals, debts, habits, diary, lessons, words];
      const failed = required.find((r) => r.error);
      if (failed?.error) throw failed.error;

      const deviceTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      const storedTz = (settings.data as any)?.timezone || (profile.data as any)?.timezone;
      const tz = storedTz && storedTz !== "UTC" ? storedTz : deviceTz;

      const meta = (user.user_metadata ?? {}) as Record<string, any>;

      return {
        raw: {
          tz,
          transactions: (tx.data ?? []) as any,
          goals: (goals.data ?? []) as any,
          debts: (debts.data ?? []) as any,
          // The savings/debt log may not exist yet — treat as "not tracked" instead of failing.
          events: events.error ? null : ((events.data ?? []) as any),
          habits: (habits.data ?? []) as any,
          diary: ((diary.data ?? []) as any[]).map((d) => ({
            entry_type: d.entry_type,
            completed: d.completed,
            created_at: d.created_at,
            ...("completed_at" in d ? { completed_at: d.completed_at } : {}),
          })),
          lessons: (lessons.data ?? []) as any,
          words: (words.data ?? []) as any,
        },
        user: {
          id: uid,
          email: user.email ?? null,
          metaName: meta.full_name || meta.name || null,
          avatarUrl: meta.avatar_url || meta.picture || null,
        },
        profile: (profile.data as any) ?? null,
      };
    },
  });
}
