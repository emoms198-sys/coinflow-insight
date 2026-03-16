import { useState, useEffect } from "react";
import { Quote } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";

const STORAGE_KEY = "daily_quote";

interface StoredQuote {
  date: string;
  quote: string;
  author: string | null;
}

const DailyQuote = () => {
  const { t } = useFinance();
  const [quote, setQuote] = useState<string>("");
  const [author, setAuthor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadQuote = async () => {
      const todayStr = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD in local tz

      // Check localStorage
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          const parsed: StoredQuote = JSON.parse(stored);
          if (parsed.date === todayStr && parsed.quote) {
            setQuote(parsed.quote);
            setAuthor(parsed.author);
            setLoading(false);
            return;
          }
        }
      } catch {}

      // Fetch random quote from DB
      const { data, error } = await supabase
        .from("daily_quotes")
        .select("quote, author")
        .order("id")
        .limit(500);

      if (!error && data && data.length > 0) {
        const random = data[Math.floor(Math.random() * data.length)];
        const stored: StoredQuote = { date: todayStr, quote: random.quote, author: random.author };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
        setQuote(random.quote);
        setAuthor(random.author);
      }
      setLoading(false);
    };

    loadQuote();
  }, []);

  if (loading || !quote) return null;

  return (
    <div className="card-glass p-4 relative overflow-hidden">
      <Quote size={40} className="absolute -top-1 -left-1 text-primary/10" />
      <p className="text-sm text-foreground italic leading-relaxed pl-4">
        «{quote}»
      </p>
      {author && (
        <p className="text-[11px] text-muted-foreground mt-2 pl-4 font-medium">
          — {author}
        </p>
      )}
    </div>
  );
};

export default DailyQuote;
