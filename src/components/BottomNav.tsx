import { LayoutDashboard, Zap, BookOpen, Bot, MessageCircle } from "lucide-react";
import { motion } from "framer-motion";
import { useFinance, Screen } from "@/contexts/FinanceContext";

interface BottomNavProps {
  active: Screen;
  onChange: (s: Screen) => void;
}

const tabs: { id: Screen; labelRu: string; labelEn: string; icon: React.ElementType }[] = [
  { id: "dashboard", labelRu: "Главная", labelEn: "Home", icon: LayoutDashboard },
  { id: "habits", labelRu: "Привычки", labelEn: "Habits", icon: Zap },
  { id: "ai_chat", labelRu: "AI Чат", labelEn: "AI Chat", icon: Bot },
  { id: "chats", labelRu: "Чаты", labelEn: "Chats", icon: MessageCircle },
  { id: "diary", labelRu: "Дневник", labelEn: "Diary", icon: BookOpen },
];

const BottomNav = ({ active, onChange }: BottomNavProps) => {
  const { t, hiddenScreens } = useFinance();
  const inFlow = active === "chats" || active === "ai_chat" || active === "habits";
  const visibleTabs = tabs.filter((tab) => !hiddenScreens.includes(tab.id));

  return (
    <nav style={inFlow ? { paddingBottom: "env(safe-area-inset-bottom, 0px)" } : undefined} className={`${inFlow ? "relative shrink-0" : "fixed bottom-0 left-0 right-0"} z-50 bg-card/95 backdrop-blur-xl border-t border-border`}>
      <div className="max-w-md mx-auto flex items-center justify-around py-2 px-2">
        {visibleTabs.map((tab) => {
          const isActive = active === tab.id;
          return (
            <button key={tab.id} onClick={() => onChange(tab.id)}
              className="relative flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-colors">
              {isActive && (
                <motion.div layoutId="nav-pill" className="absolute inset-0 bg-primary/10 rounded-xl"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }} />
              )}
              <tab.icon size={20} className={isActive ? "text-primary relative z-10" : "text-muted-foreground relative z-10"} />
              <span className={`text-[10px] font-medium relative z-10 ${isActive ? "text-primary" : "text-muted-foreground"}`}>
                {t(tab.labelRu, tab.labelEn)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomNav;
