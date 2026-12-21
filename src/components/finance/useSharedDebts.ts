import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SharedDebt {
  id: string;
  creditor_user_id: string;
  debtor_user_id: string | null;
  pending_debtor_id: string | null;
  pending_terms: { amount: number; description: string; deadline: string | null } | null;
  amount: number;
  paid_amount: number;
  description: string;
  deadline: string | null;
  status: "active" | "pending_confirmation" | "completed" | "revoked";
  invite_token: string | null;
  invite_expires_at: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface DebtPayment {
  id: string;
  debt_id: string;
  amount: number;
  comment: string | null;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
  confirmed_at: string | null;
}

export interface DebtPerson { id: string; username: string | null; full_name: string | null; avatar_url: string | null }

/** Social debts the signed-in user takes part in (or is invited to), their payments and the people involved; refreshed live. */
export function useSharedDebts() {
  const [uid, setUid] = useState<string | null>(null);
  const [debts, setDebts] = useState<SharedDebt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [people, setPeople] = useState<Record<string, DebtPerson>>({});

  const load = useCallback(async () => {
    const { data: sess } = await supabase.auth.getUser();
    const userId = sess.user?.id;
    if (!userId) return;
    setUid(userId);
    const { data } = await supabase.from("shared_debts").select("*")
      .or(`creditor_user_id.eq.${userId},debtor_user_id.eq.${userId},pending_debtor_id.eq.${userId}`)
      .order("created_at", { ascending: false }).order("id").limit(300);
    if (!data) return;
    const rows = data as unknown as SharedDebt[];
    setDebts(rows);
    const ids = rows.map((row) => row.id);
    if (ids.length) {
      const { data: pays } = await supabase.from("debt_payments").select("*").in("debt_id", ids).order("created_at", { ascending: false }).order("id").limit(1000);
      setPayments((pays ?? []) as DebtPayment[]);
    } else setPayments([]);
    const personIds = [...new Set(rows.flatMap((row) => [row.creditor_user_id, row.debtor_user_id, row.pending_debtor_id]).filter((id): id is string => !!id && id !== userId))];
    if (personIds.length) {
      const { data: profiles } = await supabase.rpc("get_cube_profiles", { _ids: personIds });
      setPeople(Object.fromEntries((profiles ?? []).map((profile) => [profile.id, profile as DebtPerson])));
    } else setPeople({});
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!uid) return;
    const channel = supabase.channel("shared_debts_" + uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "shared_debts" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "debt_payments" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid, load]);

  return { uid, debts, payments, people, reload: load };
}

export type SharedDebtsData = ReturnType<typeof useSharedDebts>;

export function personName(person: DebtPerson | undefined, fallback: string) {
  return person?.full_name?.trim() || (person?.username ? `@${person.username}` : fallback);
}
