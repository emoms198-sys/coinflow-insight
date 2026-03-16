import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import AuthPage from "./components/AuthPage";
import Onboarding from "./components/Onboarding";

const queryClient = new QueryClient();

const AppInner = () => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);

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

  // Check onboarding status when session is available
  useEffect(() => {
    if (!session?.user?.id) {
      setOnboardingChecked(true);
      return;
    }

    const checkOnboarding = async () => {
      const uid = session.user.id;

      // Check if user_settings record exists
      const { data: settings } = await supabase
        .from("user_settings")
        .select("onboarding_completed")
        .eq("user_id", uid)
        .maybeSingle();

      if (settings) {
        // Record exists
        setShowOnboarding(!settings.onboarding_completed);
      } else {
        // No record — check if user has any data (existing user)
        const { count } = await supabase
          .from("transactions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid);

        if (count && count > 0) {
          // Existing user — skip onboarding, create record
          await supabase.from("user_settings").insert({
            user_id: uid,
            onboarding_completed: true,
          });
          setShowOnboarding(false);
        } else {
          // New user — show onboarding
          await supabase.from("user_settings").insert({
            user_id: uid,
            onboarding_completed: false,
          });
          setShowOnboarding(true);
        }
      }
      setOnboardingChecked(true);
    };

    checkOnboarding();
  }, [session?.user?.id]);

  if (loading || !onboardingChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  if (!session) {
    return <AuthPage />;
  }

  if (showOnboarding) {
    return (
      <Onboarding
        userId={session.user.id}
        onComplete={() => setShowOnboarding(false)}
      />
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Index />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <AppInner />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
