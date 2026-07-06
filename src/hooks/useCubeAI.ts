import { useCallback, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Section = "finance" | "habits" | "english" | "diary" | "chat" | "general";
type Action = string;

export function useCubeAI() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const invoke = useCallback(
    async <T = { text: string }>(section: Section, action: Action, data?: Record<string, any>): Promise<T | null> => {
      setLoading(true);
      setError(null);
      try {
        const { data: userData } = await supabase.auth.getUser();
        const uid = userData.user?.id;
        if (!uid) throw new Error("Не авторизован");
        const res = await supabase.functions.invoke("cube_ai", {
          body: { user_id: uid, section, action, data: data ?? {} },
        });
        if (res.error) throw new Error(res.error.message || "Ошибка AI");
        return res.data as T;
      } catch (e: any) {
        setError(e.message || "Ошибка");
        return null;
      } finally {
        setLoading(false);
      }
    },
    []
  );

  return { invoke, loading, error };
}

// Attempt to extract JSON out of a Claude response (handles ```json fences)
export function extractJson<T = any>(text: string): T | null {
  if (!text) return null;
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = (fenced ? fenced[1] : text).trim();
  const start = raw.indexOf("{");
  const startArr = raw.indexOf("[");
  const s = start === -1 ? startArr : startArr === -1 ? start : Math.min(start, startArr);
  if (s === -1) return null;
  const candidate = raw.slice(s);
  try {
    return JSON.parse(candidate) as T;
  } catch {
    // find last closing brace/bracket
    for (let i = candidate.length; i > 0; i--) {
      const c = candidate[i - 1];
      if (c === "}" || c === "]") {
        try {
          return JSON.parse(candidate.slice(0, i)) as T;
        } catch {
          continue;
        }
      }
    }
    return null;
  }
}
