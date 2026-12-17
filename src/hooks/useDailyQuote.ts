import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const STORAGE_KEY = "daily_quote";

interface StoredQuote { date: string; quote: string; author: string | null }

/** One quote per day from Cube's quote collection, remembered on the device until tomorrow. */
export function useDailyQuote() {
  const [quote, setQuote] = useState<{ quote: string; author: string | null } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const today = new Date().toLocaleDateString("sv-SE");
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed: StoredQuote = JSON.parse(stored);
          if (parsed.date === today && parsed.quote) {
            if (active) { setQuote({ quote: parsed.quote, author: parsed.author }); setLoading(false); }
            return;
          }
        }
      } catch { /* ignore a broken cache */ }

      const { data, error } = await supabase.from("daily_quotes").select("quote, author").order("id").limit(500);
      if (!active) return;
      if (!error && data && data.length > 0) {
        const random = data[Math.floor(Math.random() * data.length)];
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ date: today, quote: random.quote, author: random.author })); } catch { /* ignore */ }
        setQuote({ quote: random.quote, author: random.author });
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, []);

  return { quote, loading };
}
