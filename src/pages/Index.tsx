import { useState, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FinanceProvider } from "@/contexts/FinanceContext";
import BottomNav from "@/components/BottomNav";
import Dashboard from "@/components/Dashboard";
import HabitTracker from "@/components/HabitTracker";
import EnglishWords from "@/components/EnglishWords";
import Diary from "@/components/Diary";
import AuthPage from "@/components/AuthPage";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";

type Screen = "dashboard" | "habits" | "english" | "diary";

const screens: Record<Screen, React.FC> = {
  dashboard: Dashboard,
  habits: () => (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto">
      <HabitTracker />
    </div>
  ),
  english: EnglishWords,
  diary: Diary,
};

const Index = () => {
  const [active, setActive] = useState<Screen>("dashboard");
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!session) {
    return <AuthPage />;
  }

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
