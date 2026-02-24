import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FinanceProvider } from "@/contexts/FinanceContext";
import BottomNav from "@/components/BottomNav";
import Dashboard from "@/components/Dashboard";
import Transactions from "@/components/Transactions";
import EnglishWords from "@/components/EnglishWords";
import Diary from "@/components/Diary";
import AddOperationDialog from "@/components/AddOperationDialog";

type Screen = "dashboard" | "transactions" | "english" | "diary";

const screens: Record<Screen, React.FC> = {
  dashboard: Dashboard,
  transactions: Transactions,
  english: EnglishWords,
  diary: Diary,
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
        <AddOperationDialog />
        <BottomNav active={active} onChange={setActive} />
      </div>
    </FinanceProvider>
  );
};

export default Index;
