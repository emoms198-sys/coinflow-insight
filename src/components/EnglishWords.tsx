import { motion } from "framer-motion";
import { BookOpen, RefreshCw, CheckCircle2, Circle } from "lucide-react";
import { useFinance } from "@/contexts/FinanceContext";
import { useMemo, useEffect, useState } from "react";

interface Word {
  en: string;
  transcription: string;
  ru: string;
  level: number;
}

const WORD_BANK: Word[] = [
  // Level 1
  { en: "yes", transcription: "/jɛs/", ru: "да", level: 1 },
  { en: "no", transcription: "/noʊ/", ru: "нет", level: 1 },
  { en: "hello", transcription: "/həˈloʊ/", ru: "привет", level: 1 },
  { en: "thank", transcription: "/θæŋk/", ru: "благодарить", level: 1 },
  { en: "good", transcription: "/ɡʊd/", ru: "хороший", level: 1 },
  { en: "time", transcription: "/taɪm/", ru: "время", level: 1 },
  { en: "money", transcription: "/ˈmʌni/", ru: "деньги", level: 1 },
  { en: "work", transcription: "/wɜːrk/", ru: "работа", level: 1 },
  { en: "help", transcription: "/hɛlp/", ru: "помощь", level: 1 },
  { en: "need", transcription: "/niːd/", ru: "нужно", level: 1 },
  { en: "day", transcription: "/deɪ/", ru: "день", level: 1 },
  { en: "name", transcription: "/neɪm/", ru: "имя", level: 1 },
  { en: "water", transcription: "/ˈwɔːtər/", ru: "вода", level: 1 },
  { en: "food", transcription: "/fuːd/", ru: "еда", level: 1 },
  { en: "home", transcription: "/hoʊm/", ru: "дом", level: 1 },
  // Level 2
  { en: "budget", transcription: "/ˈbʌdʒɪt/", ru: "бюджет", level: 2 },
  { en: "balance", transcription: "/ˈbæləns/", ru: "баланс", level: 2 },
  { en: "income", transcription: "/ˈɪnkʌm/", ru: "доход", level: 2 },
  { en: "expense", transcription: "/ɪkˈspɛns/", ru: "расход", level: 2 },
  { en: "savings", transcription: "/ˈseɪvɪŋz/", ru: "накопления", level: 2 },
  { en: "profit", transcription: "/ˈprɒfɪt/", ru: "прибыль", level: 2 },
  { en: "growth", transcription: "/ɡroʊθ/", ru: "рост", level: 2 },
  { en: "success", transcription: "/səkˈsɛs/", ru: "успех", level: 2 },
  { en: "improve", transcription: "/ɪmˈpruːv/", ru: "улучшать", level: 2 },
  { en: "achieve", transcription: "/əˈtʃiːv/", ru: "достигать", level: 2 },
  { en: "market", transcription: "/ˈmɑːrkɪt/", ru: "рынок", level: 2 },
  { en: "price", transcription: "/praɪs/", ru: "цена", level: 2 },
  { en: "value", transcription: "/ˈvæljuː/", ru: "ценность", level: 2 },
  { en: "trade", transcription: "/treɪd/", ru: "торговля", level: 2 },
  { en: "manage", transcription: "/ˈmænɪdʒ/", ru: "управлять", level: 2 },
  // Level 3
  { en: "capital", transcription: "/ˈkæpɪtl/", ru: "капитал", level: 3 },
  { en: "currency", transcription: "/ˈkʌrənsi/", ru: "валюта", level: 3 },
  { en: "deposit", transcription: "/dɪˈpɒzɪt/", ru: "вклад", level: 3 },
  { en: "invest", transcription: "/ɪnˈvɛst/", ru: "инвестировать", level: 3 },
  { en: "revenue", transcription: "/ˈrɛvənjuː/", ru: "выручка", level: 3 },
  { en: "transfer", transcription: "/ˈtrænsfɜːr/", ru: "перевод", level: 3 },
  { en: "strategy", transcription: "/ˈstrætədʒi/", ru: "стратегия", level: 3 },
  { en: "valuable", transcription: "/ˈvæljʊəbl/", ru: "ценный", level: 3 },
  { en: "patience", transcription: "/ˈpeɪʃəns/", ru: "терпение", level: 3 },
  { en: "knowledge", transcription: "/ˈnɒlɪdʒ/", ru: "знание", level: 3 },
  { en: "interest", transcription: "/ˈɪntrəst/", ru: "процент", level: 3 },
  { en: "account", transcription: "/əˈkaʊnt/", ru: "счёт", level: 3 },
  { en: "payment", transcription: "/ˈpeɪmənt/", ru: "платёж", level: 3 },
  { en: "receipt", transcription: "/rɪˈsiːt/", ru: "квитанция", level: 3 },
  { en: "contract", transcription: "/ˈkɒntrækt/", ru: "контракт", level: 3 },
  // Level 4
  { en: "mortgage", transcription: "/ˈmɔːɡɪdʒ/", ru: "ипотека", level: 4 },
  { en: "negotiate", transcription: "/nɪˈɡoʊʃieɪt/", ru: "вести переговоры", level: 4 },
  { en: "leverage", transcription: "/ˈlɛvərɪdʒ/", ru: "рычаг", level: 4 },
  { en: "dividend", transcription: "/ˈdɪvɪdɛnd/", ru: "дивиденд", level: 4 },
  { en: "compound", transcription: "/ˈkɒmpaʊnd/", ru: "сложный процент", level: 4 },
  { en: "diligent", transcription: "/ˈdɪlɪdʒənt/", ru: "усердный", level: 4 },
  { en: "efficient", transcription: "/ɪˈfɪʃənt/", ru: "эффективный", level: 4 },
  { en: "obstacle", transcription: "/ˈɒbstəkl/", ru: "препятствие", level: 4 },
  { en: "venture", transcription: "/ˈvɛntʃər/", ru: "предприятие", level: 4 },
  { en: "ambition", transcription: "/æmˈbɪʃən/", ru: "амбиция", level: 4 },
  { en: "portfolio", transcription: "/pɔːrtˈfoʊlioʊ/", ru: "портфель", level: 4 },
  { en: "guarantee", transcription: "/ˌɡærənˈtiː/", ru: "гарантия", level: 4 },
  { en: "inventory", transcription: "/ˈɪnvəntɔːri/", ru: "инвентарь", level: 4 },
  { en: "liability", transcription: "/ˌlaɪəˈbɪləti/", ru: "обязательство", level: 4 },
  { en: "insurance", transcription: "/ɪnˈʃʊərəns/", ru: "страховка", level: 4 },
  // Level 5
  { en: "abundance", transcription: "/əˈbʌndəns/", ru: "изобилие", level: 5 },
  { en: "endeavor", transcription: "/ɪnˈdɛvər/", ru: "стремление", level: 5 },
  { en: "flourish", transcription: "/ˈflʌrɪʃ/", ru: "процветать", level: 5 },
  { en: "thrive", transcription: "/θraɪv/", ru: "процветать", level: 5 },
  { en: "fortune", transcription: "/ˈfɔːtʃuːn/", ru: "состояние", level: 5 },
  { en: "wealth", transcription: "/wɛlθ/", ru: "богатство", level: 5 },
  { en: "wisdom", transcription: "/ˈwɪzdəm/", ru: "мудрость", level: 5 },
  { en: "deadline", transcription: "/ˈdɛdlaɪn/", ru: "крайний срок", level: 5 },
  { en: "economy", transcription: "/ɪˈkɒnəmi/", ru: "экономика", level: 5 },
  { en: "purpose", transcription: "/ˈpɜːpəs/", ru: "цель", level: 5 },
  { en: "prosperity", transcription: "/prɒˈspɛrɪti/", ru: "процветание", level: 5 },
  { en: "resilience", transcription: "/rɪˈzɪliəns/", ru: "устойчивость", level: 5 },
  { en: "autonomous", transcription: "/ɔːˈtɒnəməs/", ru: "автономный", level: 5 },
  { en: "entrepreneur", transcription: "/ˌɒntrəprəˈnɜːr/", ru: "предприниматель", level: 5 },
  { en: "sustainable", transcription: "/səˈsteɪnəbl/", ru: "устойчивый", level: 5 },
];

const EnglishWords = () => {
  const { t, learnedWords, markWordLearned, unmarkWordLearned } = useFinance();
  const [todayKey, setTodayKey] = useState(() => new Date().toISOString().split("T")[0]);

  useEffect(() => {
    const checkMidnight = () => {
      const now = new Date().toISOString().split("T")[0];
      if (now !== todayKey) setTodayKey(now);
    };
    const interval = setInterval(checkMidnight, 30000);
    return () => clearInterval(interval);
  }, [todayKey]);

  const wordsToShow = useMemo(() => {
    const sorted = [...WORD_BANK].sort((a, b) => a.level - b.level);
    const unlearned = sorted.filter((w) => !learnedWords.includes(w.en));
    return unlearned.slice(0, 5);
  }, [learnedWords, todayKey]);

  const learnedCount = learnedWords.length;
  const totalCount = WORD_BANK.length;

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">{t("Английский", "English")}</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t(`Изучено ${learnedCount} из ${totalCount}`, `Learned ${learnedCount} of ${totalCount}`)}
          </p>
        </div>
        <div className="p-2 rounded-xl bg-secondary text-muted-foreground"><BookOpen size={20} /></div>
      </div>

      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
        <div className="h-full bg-primary rounded-full transition-all" style={{ width: `${(learnedCount / totalCount) * 100}%` }} />
      </div>

      {wordsToShow.length === 0 ? (
        <div className="card-glass p-6 text-center">
          <p className="text-lg font-bold text-income mb-1">🎉 {t("Все слова изучены!", "All words learned!")}</p>
          <p className="text-sm text-muted-foreground">{t("Вы выучили все слова!", "You've learned all the words!")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {wordsToShow.map((w, i) => {
            const isLearned = learnedWords.includes(w.en);
            return (
              <motion.div key={w.en} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }} className={`card-glass p-4 ${isLearned ? "opacity-60" : ""}`}>
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-baseline gap-3 mb-1">
                      <p className="text-lg font-bold text-foreground">{w.en}</p>
                      <p className="text-xs text-primary font-mono">{w.transcription}</p>
                      <span className="text-[9px] bg-secondary text-muted-foreground px-1.5 py-0.5 rounded">Lv.{w.level}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">{w.ru}</p>
                  </div>
                  <button onClick={() => isLearned ? unmarkWordLearned(w.en) : markWordLearned(w.en)} className="shrink-0 ml-3 mt-1">
                    {isLearned ? <CheckCircle2 size={22} className="text-income" /> : <Circle size={22} className="text-muted-foreground" />}
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      <div className="card-glass p-3 flex items-center gap-2 text-xs text-muted-foreground">
        <RefreshCw size={12} />
        {t("Новые слова каждый день в 00:00", "New words every day at 00:00")}
      </div>
    </div>
  );
};

export default EnglishWords;
