import { Quote } from "lucide-react";
import { useDailyQuote } from "@/hooks/useDailyQuote";

const DailyQuote = () => {
  const { quote, loading } = useDailyQuote();

  if (loading || !quote) return null;

  return (
    <div className="card-glass p-4 relative overflow-hidden">
      <Quote size={40} className="absolute -top-1 -left-1 text-primary/10" />
      <p className="text-sm text-foreground italic leading-relaxed pl-4">
        «{quote.quote}»
      </p>
      {quote.author && (
        <p className="text-[11px] text-muted-foreground mt-2 pl-4 font-medium">
          — {quote.author}
        </p>
      )}
    </div>
  );
};

export default DailyQuote;
