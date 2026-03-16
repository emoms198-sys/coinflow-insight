import { useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Volume2, ChevronRight, SkipForward, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface OnboardingProps {
  userId: string;
  onComplete: () => void;
}

const slides = [
  {
    emoji: "🎲",
    title: "Добро пожаловать в Cube!",
    text: "Твой помощник для финансов, привычек, английского и дневника.",
    ttsText: "Добро пожаловать в Куб! Твой помощник для финансов, привычек, английского и дневника.",
  },
  {
    emoji: "💰",
    title: "Финансы",
    text: "Отслеживай долги, доходы и расходы. Ставь цели и копи.",
    ttsText: "Финансы. Отслеживай долги, доходы и расходы. Ставь цели и копи.",
  },
  {
    emoji: "✅",
    title: "Привычки",
    text: "Формируй полезные привычки и следи за прогрессом.",
    ttsText: "Привычки. Формируй полезные привычки и следи за прогрессом.",
  },
  {
    emoji: "📖",
    title: "Английский и дневник",
    text: "Учи слова, сдавай экзамены. Записывай мысли и задачи.",
    ttsText: "Английский и дневник. Учи слова, сдавай экзамены. Записывай мысли и задачи.",
  },
];

const Onboarding = ({ userId, onComplete }: OnboardingProps) => {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const finish = async () => {
    await supabase.from("user_settings").upsert({
      user_id: userId,
      onboarding_completed: true,
    }, { onConflict: "user_id" });
    onComplete();
  };

  const playAudio = async () => {
    if (playing) return;
    setPlaying(true);
    try {
      // Use Web Speech API for Russian TTS (works on all modern browsers)
      if ("speechSynthesis" in window) {
        const utterance = new SpeechSynthesisUtterance(slides[step].ttsText);
        utterance.lang = "ru-RU";
        utterance.rate = 0.9;
        utterance.onend = () => setPlaying(false);
        utterance.onerror = () => setPlaying(false);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      } else {
        setPlaying(false);
      }
    } catch {
      setPlaying(false);
    }
  };

  const next = () => {
    window.speechSynthesis?.cancel();
    if (step < slides.length - 1) {
      setStep(step + 1);
    } else {
      finish();
    }
  };

  const isLast = step === slides.length - 1;
  const slide = slides[step];

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center px-6">
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -30 }}
          transition={{ duration: 0.3 }}
          className="flex flex-col items-center text-center max-w-sm w-full"
        >
          <span className="text-6xl mb-6">{slide.emoji}</span>
          <h1 className="text-2xl font-bold text-foreground mb-3">{slide.title}</h1>
          <p className="text-muted-foreground text-base leading-relaxed mb-8">{slide.text}</p>

          <Button
            variant="outline"
            size="icon"
            className="rounded-full h-12 w-12 mb-8 border-primary/30"
            onClick={playAudio}
            disabled={playing}
          >
            {playing ? (
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            ) : (
              <Volume2 className="h-5 w-5 text-primary" />
            )}
          </Button>
        </motion.div>
      </AnimatePresence>

      {/* Progress dots */}
      <div className="flex gap-2 mb-8">
        {slides.map((_, i) => (
          <div
            key={i}
            className={`h-2 rounded-full transition-all duration-300 ${
              i === step ? "w-6 bg-primary" : "w-2 bg-muted-foreground/30"
            }`}
          />
        ))}
      </div>

      {/* Buttons */}
      <div className="flex flex-col gap-3 w-full max-w-sm">
        <Button onClick={next} className="w-full gap-2">
          {isLast ? "Начать" : "Далее"}
          <ChevronRight className="h-4 w-4" />
        </Button>
        {!isLast && (
          <Button
            variant="ghost"
            className="w-full text-muted-foreground gap-2"
            onClick={finish}
          >
            <SkipForward className="h-4 w-4" />
            Пропустить
          </Button>
        )}
      </div>
    </div>
  );
};

export default Onboarding;
