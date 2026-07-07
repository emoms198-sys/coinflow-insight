import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, ChevronRight, SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface OnboardingProps {
  userId: string;
  onComplete: () => void;
}

type Slide = {
  icon: string;
  title: string;
  text: string;
  tts: string;
};

const slides: Slide[] = [
  {
    icon: "🎲",
    title: "Добро пожаловать в Cube",
    text: "Твой личный коуч, бухгалтер и тренер в одном приложении.",
    tts: "Привет! Добро пожаловать в Cube. Я твой личный коуч, бухгалтер и тренер в одном приложении. Давай покажу тебе как это работает.",
  },
  {
    icon: "💰",
    title: "Финансы",
    text: "Отслеживай долги и цели. Cube подскажет, сколько откладывать каждый день, чтобы закрыть долг вовремя.",
    tts: "Раздел Финансы. Здесь ты отслеживаешь долги и цели. Добавь свой долг, укажи срок, и Cube каждый день будет говорить тебе сколько нужно откладывать чтобы закрыть его вовремя.",
  },
  {
    icon: "✅",
    title: "Привычки",
    text: "Зал, английский, медитация. AI следит за нагрузкой и подберёт программу под тебя.",
    tts: "Трекер привычек. Добавь свои ежедневные цели: зал, английский, медитация. Cube AI следит за твоей нагрузкой и предупреждает если ты берёшь слишком много. Нажми на привычку — и AI подберёт программу специально для тебя.",
  },
  {
    icon: "🤖",
    title: "AI Ассистент",
    text: "Виртуальный друг, который знает всё о тебе. Финансы, тренировки, Mind Map — спроси что угодно.",
    tts: "AI Ассистент. Это твой виртуальный друг который знает всё о тебе. Спроси его про финансы, попроси составить план тренировки или построить Mind Map для твоей бизнес идеи. Он отвечает на любые вопросы.",
  },
  {
    icon: "🇬🇧",
    title: "Английский",
    text: "3512 слов, 6 уровней от базового до мастерства. AI определит твой уровень и составит план.",
    tts: "Английский язык. Три тысячи пятьсот двенадцать слов, шесть уровней от базового до мастерства. Пройди тест, AI определит твой уровень и составит персональный план обучения.",
  },
  {
    icon: "📖",
    title: "Дневник и Mind Map",
    text: "Записывай мысли и идеи. Опиши бизнес-идею — AI построит детальную карту.",
    tts: "Дневник и Mind Map. Записывай мысли и идеи. Опиши свою бизнес идею, и AI за несколько секунд построит детальную карту со всеми направлениями.",
  },
  {
    icon: "🚀",
    title: "Всё готово!",
    text: "Первые 14 дней Cube изучает тебя. Потом AI перестроится под твой ритм и станет точнее любого тренера.",
    tts: "Всё готово! Cube будет изучать тебя первые четырнадцать дней. После этого AI полностью перестроится под твой ритм жизни и станет точнее любого живого тренера. Начнём?",
  },
];

const pickRussianVoice = (): SpeechSynthesisVoice | null => {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const ru = voices.filter((v) => v.lang?.toLowerCase().startsWith("ru"));
  if (!ru.length) return null;
  // Prefer female-sounding names if available
  const preferred = ru.find((v) => /milena|katya|katia|tatyana|alena|female|женск/i.test(v.name));
  return preferred || ru[0];
};

const Onboarding = ({ userId, onComplete }: OnboardingProps) => {
  const [step, setStep] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const spokenFor = useRef<number>(-1);

  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "ru-RU";
      u.rate = 0.9;
      u.pitch = 1.1;
      u.volume = 1;
      const voice = pickRussianVoice();
      if (voice) u.voice = voice;
      u.onstart = () => setSpeaking(true);
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(u);
    } catch {
      setSpeaking(false);
    }
  }, []);

  // Preload voice list (some browsers populate async)
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () => window.speechSynthesis.getVoices();
    load();
    window.speechSynthesis.addEventListener?.("voiceschanged", load);
    return () => window.speechSynthesis.removeEventListener?.("voiceschanged", load);
  }, []);

  // Auto-speak on slide change (once per step)
  useEffect(() => {
    if (spokenFor.current === step) return;
    spokenFor.current = step;
    const timer = setTimeout(() => speak(slides[step].tts), 350);
    return () => clearTimeout(timer);
  }, [step, speak]);

  useEffect(() => {
    return () => {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const finish = async () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    await supabase
      .from("user_settings")
      .upsert({ user_id: userId, onboarding_completed: true }, { onConflict: "user_id" });
    onComplete();
  };

  const next = () => {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeaking(false);
    if (step < slides.length - 1) setStep(step + 1);
    else finish();
  };

  const isLast = step === slides.length - 1;
  const slide = slides[step];

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-between px-6 py-10 max-w-md mx-auto">
      <div className="flex-1 flex flex-col items-center justify-center w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ duration: 0.35 }}
            className="flex flex-col items-center text-center w-full"
          >
            <div className="relative flex items-center justify-center mb-8">
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.5, ease: "easeOut" }}
                className="w-32 h-32 rounded-3xl bg-primary/10 border border-primary/20 flex items-center justify-center text-7xl shadow-[0_0_60px_-15px_hsl(var(--primary)/0.4)]"
              >
                {slide.icon}
              </motion.div>

              {/* Voice wave animation */}
              <div className="absolute -right-2 top-1/2 -translate-y-1/2 flex items-end gap-1 h-10 pl-2">
                {[0, 1, 2, 3].map((i) => (
                  <motion.span
                    key={i}
                    className="w-1 rounded-full bg-primary"
                    animate={
                      speaking
                        ? { height: ["20%", "100%", "40%", "80%", "30%"] }
                        : { height: "20%" }
                    }
                    transition={{
                      duration: 0.9,
                      repeat: speaking ? Infinity : 0,
                      delay: i * 0.12,
                      ease: "easeInOut",
                    }}
                    style={{ height: "20%" }}
                  />
                ))}
              </div>
            </div>

            <h1 className="text-2xl font-bold text-foreground mb-3 px-2">{slide.title}</h1>
            <p className="text-muted-foreground text-base leading-relaxed mb-8 max-w-xs">
              {slide.text}
            </p>

            <Button
              variant="outline"
              size="sm"
              className="rounded-full gap-2 border-primary/30 text-primary hover:bg-primary/10"
              onClick={() => speak(slide.tts)}
            >
              <Volume2 className="h-4 w-4" />
              {speaking ? "Слушаю..." : "Повторить"}
            </Button>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Progress dots */}
      <div className="flex gap-2 mb-6">
        {slides.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === step ? "w-6 bg-primary" : "w-1.5 bg-muted-foreground/30"
            }`}
          />
        ))}
      </div>

      {/* Buttons */}
      <div className="flex flex-col gap-2 w-full">
        <Button onClick={next} className="w-full gap-2 h-12 rounded-2xl text-base">
          {isLast ? "Начать" : "Далее"}
          <ChevronRight className="h-4 w-4" />
        </Button>
        {!isLast && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full text-muted-foreground text-xs gap-2"
            onClick={finish}
          >
            <SkipForward className="h-3.5 w-3.5" />
            Пропустить
          </Button>
        )}
      </div>
    </div>
  );
};

export default Onboarding;
