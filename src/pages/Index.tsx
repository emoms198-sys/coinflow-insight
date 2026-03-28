import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FinanceProvider, Screen } from "@/contexts/FinanceContext";
import BottomNav from "@/components/BottomNav";
import Dashboard from "@/components/Dashboard";
import HabitTracker from "@/components/HabitTracker";
import EnglishWords from "@/components/EnglishWords";
import Diary from "@/components/Diary";
import AiChat from "@/components/AiChat";

const screens: Record<Screen, React.FC> = {
  dashboard: Dashboard,
  habits: () => (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto">
      <HabitTracker />
    </div>
  ),
  english: EnglishWords,
  diary: Diary,
  ai_chat: AiChat,
};

const Index = () => {
  const [active, setActive] = useState<Screen>("dashboard");

  const ActiveScreen = screens[active];

  return (
    <FinanceProvider>
      <div className="min-h-screen bg-background max-w-md mx-auto relative overflow-x-hidden">
        <AnimatePresence mode="wait">
          <motion.div key={active}
            initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
            <ActiveScreen />
          </motion.div>
        </AnimatePresence>
        <BottomNav active={active} onChange={setActive} />
      </div>
    </FinanceProvider>
  );
};

export default Index;
