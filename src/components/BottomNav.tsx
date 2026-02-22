import { LayoutDashboard, ArrowLeftRight, Calculator, BarChart3 } from "lucide-react";
import { motion } from "framer-motion";

type Screen = "dashboard" | "transactions" | "calculator" | "analytics";

interface BottomNavProps {
  active: Screen;
  onChange: (s: Screen) => void;
}

const tabs: { id: Screen; label: string; icon: React.ElementType }[] = [
  { id: "dashboard", label: "Главная", icon: LayoutDashboard },
  { id: "transactions", label: "История", icon: ArrowLeftRight },
  { id: "calculator", label: "Калькулятор", icon: Calculator },
  { id: "analytics", label: "Аналитика", icon: BarChart3 },
];

const BottomNav = ({ active, onChange }: BottomNavProps) => (
  <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-xl border-t border-border">
    <div className="max-w-md mx-auto flex items-center justify-around py-2 px-2">
      {tabs.map((tab) => {
        const isActive = active === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className="relative flex flex-col items-center gap-0.5 py-1 px-3 rounded-xl transition-colors"
          >
            {isActive && (
              <motion.div
                layoutId="nav-pill"
                className="absolute inset-0 bg-primary/10 rounded-xl"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
            <tab.icon
              size={20}
              className={isActive ? "text-primary relative z-10" : "text-muted-foreground relative z-10"}
            />
            <span
              className={`text-[10px] font-medium relative z-10 ${
                isActive ? "text-primary" : "text-muted-foreground"
              }`}
            >
              {tab.label}
            </span>
          </button>
        );
      })}
    </div>
  </nav>
);

export default BottomNav;
