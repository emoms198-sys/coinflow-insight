import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { FinanceProvider, Screen, useFinance } from "@/contexts/FinanceContext";
import BottomNav from "@/components/BottomNav";
import Dashboard from "@/components/Dashboard";
import HabitTracker from "@/components/HabitTracker";
import EnglishWords from "@/components/EnglishWords";
import Diary from "@/components/Diary";
import AiChat from "@/components/AiChat";
import CubeChat from "@/components/chat/CubeChat";
import { AI_CHAT_NAVIGATE_EVENT } from "@/lib/aiChatBridge";
import { CUBE_NAVIGATE_EVENT } from "@/lib/ai/agent";

const IndexInner = () => {
  const [active, setActive] = useState<Screen>(() => new URLSearchParams(window.location.search).has("chat_invite") ? "chats" : "dashboard");
  const { t } = useFinance();
  const [chatViewport, setChatViewport] = useState({ height: window.visualViewport?.height || window.innerHeight, top: 0 });

  const fullHeight = active === "chats" || active === "ai_chat";

  useEffect(() => {
    if (!fullHeight) return;
    const viewport = window.visualViewport;
    const update = () => setChatViewport({ height: viewport?.height || window.innerHeight, top: viewport?.offsetTop || 0 });
    update();
    viewport?.addEventListener("resize", update);
    viewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    return () => {
      viewport?.removeEventListener("resize", update);
      viewport?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [fullHeight]);

  useEffect(() => {
    const handler = () => setActive("ai_chat");
    // Cards and hints in the AI chat open the section their record lives in.
    const open = (event: Event) => {
      const screen = (event as CustomEvent<Screen>).detail;
      if (["dashboard", "habits", "english", "diary", "ai_chat", "chats"].includes(screen)) setActive(screen);
    };
    window.addEventListener(AI_CHAT_NAVIGATE_EVENT, handler);
    window.addEventListener(CUBE_NAVIGATE_EVENT, open);
    return () => {
      window.removeEventListener(AI_CHAT_NAVIGATE_EVENT, handler);
      window.removeEventListener(CUBE_NAVIGATE_EVENT, open);
    };
  }, []);

  const renderScreen = () => {
    switch (active) {
      case "dashboard":
        return <Dashboard />;
      case "habits":
        return (
          <div className="px-5 pt-12 pb-24 max-w-md mx-auto">
            <HabitTracker onOpenEnglish={() => setActive("english")} />
          </div>
        );
      case "english":
        return (
          <div className="relative">
            <div className="fixed top-0 left-0 right-0 z-40 max-w-md mx-auto bg-background/95 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-2">
              <button
                onClick={() => setActive("habits")}
                className="flex items-center gap-2 text-foreground"
              >
                <ArrowLeft size={18} />
                <span className="text-sm font-medium">{t("Назад", "Back")}</span>
              </button>
            </div>
            <div className="pt-12">
              <EnglishWords />
            </div>
          </div>
        );
      case "diary":
        return <Diary />;
      case "ai_chat":
        return <AiChat />;
      case "chats":
        return <CubeChat />;
    }
  };

  return (
    <div style={fullHeight ? { height: chatViewport.height, top: chatViewport.top } : undefined} className={`bg-background mx-auto relative ${fullHeight ? `${active === "chats" ? "max-w-6xl" : "max-w-3xl"} flex flex-col overflow-hidden` : "min-h-screen max-w-md overflow-x-hidden"}`}>
      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          className={fullHeight ? "flex-1 min-h-0 overflow-hidden" : undefined}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
        >
          {renderScreen()}
        </motion.div>
      </AnimatePresence>
      <BottomNav active={active} onChange={setActive} />
    </div>
  );
};

const Index = () => (
  <FinanceProvider>
    <IndexInner />
  </FinanceProvider>
);

export default Index;
