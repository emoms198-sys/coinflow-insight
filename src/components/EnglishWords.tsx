import { motion } from "framer-motion";
import { BookOpen, RefreshCw } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { useMemo } from "react";

interface Word {
  en: string;
  transcription: string;
  ru: string;
}

const WORD_BANK: Word[] = [
  { en: "abundance", transcription: "/əˈbʌndəns/", ru: "изобилие" },
  { en: "achieve", transcription: "/əˈtʃiːv/", ru: "достигать" },
  { en: "balance", transcription: "/ˈbæləns/", ru: "баланс" },
  { en: "budget", transcription: "/ˈbʌdʒɪt/", ru: "бюджет" },
  { en: "capital", transcription: "/ˈkæpɪtl/", ru: "капитал" },
  { en: "currency", transcription: "/ˈkʌrənsi/", ru: "валюта" },
  { en: "deadline", transcription: "/ˈdɛdlaɪn/", ru: "крайний срок" },
  { en: "deposit", transcription: "/dɪˈpɒzɪt/", ru: "вклад" },
  { en: "diligent", transcription: "/ˈdɪlɪdʒənt/", ru: "усердный" },
  { en: "economy", transcription: "/ɪˈkɒnəmi/", ru: "экономика" },
  { en: "efficient", transcription: "/ɪˈfɪʃənt/", ru: "эффективный" },
  { en: "expense", transcription: "/ɪkˈspɛns/", ru: "расход" },
  { en: "fortune", transcription: "/ˈfɔːtʃuːn/", ru: "состояние" },
  { en: "growth", transcription: "/ɡroʊθ/", ru: "рост" },
  { en: "improve", transcription: "/ɪmˈpruːv/", ru: "улучшать" },
  { en: "income", transcription: "/ˈɪnkʌm/", ru: "доход" },
  { en: "invest", transcription: "/ɪnˈvɛst/", ru: "инвестировать" },
  { en: "knowledge", transcription: "/ˈnɒlɪdʒ/", ru: "знание" },
  { en: "leverage", transcription: "/ˈlɛvərɪdʒ/", ru: "рычаг" },
  { en: "mortgage", transcription: "/ˈmɔːɡɪdʒ/", ru: "ипотека" },
  { en: "negotiate", transcription: "/nɪˈɡoʊʃieɪt/", ru: "вести переговоры" },
  { en: "obstacle", transcription: "/ˈɒbstəkl/", ru: "препятствие" },
  { en: "patience", transcription: "/ˈpeɪʃəns/", ru: "терпение" },
  { en: "profit", transcription: "/ˈprɒfɪt/", ru: "прибыль" },
  { en: "purpose", transcription: "/ˈpɜːpəs/", ru: "цель" },
  { en: "revenue", transcription: "/ˈrɛvənjuː/", ru: "выручка" },
  { en: "savings", transcription: "/ˈseɪvɪŋz/", ru: "накопления" },
  { en: "strategy", transcription: "/ˈstrætədʒi/", ru: "стратегия" },
  { en: "success", transcription: "/səkˈsɛs/", ru: "успех" },
  { en: "thrive", transcription: "/θraɪv/", ru: "процветать" },
  { en: "transfer", transcription: "/ˈtrænsfɜːr/", ru: "перевод" },
  { en: "valuable", transcription: "/ˈvæljʊəbl/", ru: "ценный" },
  { en: "venture", transcription: "/ˈvɛntʃər/", ru: "предприятие" },
  { en: "wealth", transcription: "/wɛlθ/", ru: "богатство" },
  { en: "wisdom", transcription: "/ˈwɪzdəm/", ru: "мудрость" },
  { en: "ambition", transcription: "/æmˈbɪʃən/", ru: "амбиция" },
  { en: "compound", transcription: "/ˈkɒmpaʊnd/", ru: "сложный процент" },
  { en: "dividend", transcription: "/ˈdɪvɪdɛnd/", ru: "дивиденд" },
  { en: "endeavor", transcription: "/ɪnˈdɛvər/", ru: "стремление" },
  { en: "flourish", transcription: "/ˈflʌrɪʃ/", ru: "процветать" },
];

function getDailyWords(date: Date): Word[] {
  const dayIndex = Math.floor(date.getTime() / (1000 * 60 * 60 * 24));
  const words: Word[] = [];
  for (let i = 0; i < 5; i++) {
    words.push(WORD_BANK[(dayIndex * 5 + i) % WORD_BANK.length]);
  }
  return words;
}

const EnglishWords = () => {
  const { t } = useFinance();
  const words = useMemo(() => getDailyWords(new Date()), []);

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t("Английский", "English")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{t("5 слов на сегодня", "5 words for today")}</p>
        </div>
        <div className="p-2 rounded-xl bg-secondary text-muted-foreground">
          <BookOpen size={20} />
        </div>
      </div>

      <div className="space-y-3">
        {words.map((w, i) => (
          <motion.div
            key={w.en}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="card-glass p-4"
          >
            <div className="flex items-baseline gap-3 mb-1">
              <p className="text-lg font-bold text-foreground">{w.en}</p>
              <p className="text-xs text-primary font-mono">{w.transcription}</p>
            </div>
            <p className="text-sm text-muted-foreground">{w.ru}</p>
          </motion.div>
        ))}
      </div>

      <div className="card-glass p-3 flex items-center gap-2 text-xs text-muted-foreground">
        <RefreshCw size={12} />
        {t("Слова обновляются каждый день", "Words refresh every day")}
      </div>
    </div>
  );
};

export default EnglishWords;
