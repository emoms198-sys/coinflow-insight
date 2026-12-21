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
import { CUBE_HOME_EVENT, CUBE_NAVIGATE_EVENT } from "@/lib/navigation";
import { AchievementSync } from "@/components/profile/AchievementSync";
import { PROFILE_EXTRAS_KEY } from "@/hooks/useProfile";
import { useQueryClient } from "@tanstack/react-query";

const IndexInner = () => {
  const [active, setActive] = useState<Screen>(() => /[?&](chat_invite|community|listing|shop)=/.test(window.location.search) ? "chats" : "dashboard");
  const { t } = useFinance();
  const [chatViewport, setChatViewport] = useState({ height: window.visualViewport?.height || window.innerHeight, top: 0 });

  // The profile is where English is opened from, so leaving English returns there.
  const [returnToProfile, setReturnToProfile] = useState(false);

  // Screens that manage their own scrolling inside a fixed-height shell.
  const fullHeight = active === "chats" || active === "ai_chat" || active === "habits";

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
    window.addEventListener(AI_CHAT_NAVIGATE_EVENT, handler);
    return () => window.removeEventListener(AI_CHAT_NAVIGATE_EVENT, handler);
  }, []);

  useEffect(() => {
    const handler = (event: Event) => { setReturnToProfile(false); setActive((event as CustomEvent<Screen>).detail); };
    window.addEventListener(CUBE_NAVIGATE_EVENT, handler);
    return () => window.removeEventListener(CUBE_NAVIGATE_EVENT, handler);
  }, []);

  // Lessons and mind maps are created inside sections, so re-read them when the section changes.
  const queryClient = useQueryClient();
  useEffect(() => { queryClient.invalidateQueries({ queryKey: PROFILE_EXTRAS_KEY }); }, [active, queryClient]);

  const handleNav = (screen: Screen) => {
    if (screen === "dashboard") window.dispatchEvent(new Event(CUBE_HOME_EVENT));
    setReturnToProfile(false);
    setActive(screen);
  };

  const renderScreen = () => {
    switch (active) {
      case "dashboard":
        return <Dashboard startInProfile={returnToProfile} />;
      case "habits":
        return <HabitTracker />;
      case "english":
        return (
          <div className="relative">
            <div className="fixed top-0 left-0 right-0 z-40 max-w-md mx-auto bg-background/95 backdrop-blur-xl border-b border-border px-4 py-3 flex items-center gap-2">
              <button
                onClick={() => { setReturnToProfile(true); setActive("dashboard"); }}
                className="flex items-center gap-2 text-foreground"
              >
                <ArrowLeft size={18} />
                <span className="text-sm font-medium">{t("Профиль", "Profile")}</span>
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
    <div style={fullHeight ? { height: chatViewport.height, top: chatViewport.top } : undefined} className={`bg-background mx-auto relative ${fullHeight ? `${active === "chats" ? "max-w-6xl" : active === "habits" ? "max-w-md" : "max-w-3xl"} flex flex-col overflow-hidden` : "min-h-screen max-w-md overflow-x-hidden"}`}>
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
      <BottomNav active={active} onChange={handleNav} />
      <AchievementSync />
    </div>
  );
};

const Index = () => (
  <FinanceProvider>
    <IndexInner />
  </FinanceProvider>
);

export default Index;
