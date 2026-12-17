import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session } from "@supabase/supabase-js";
import { toast } from "sonner";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import ResetPassword from "./pages/ResetPassword";
import DebtInvite from "./pages/DebtInvite";
import AuthPage from "./components/AuthPage";
import Onboarding from "./components/Onboarding";
import OAuthConsent from "./pages/OAuthConsent";


const queryClient = new QueryClient();

const Gate = () => {
  const location = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(false);

  // Cached profile data belongs to one account: drop it whenever the signed-in user changes.
  const lastUserId = useRef<string | null | undefined>(undefined);
  const trackUser = (next: Session | null) => {
    const uid = next?.user?.id ?? null;
    if (lastUserId.current !== undefined && lastUserId.current !== uid) queryClient.clear();
    lastUserId.current = uid;
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      trackUser(session);
      setSession(session);
      setLoading(false);
    });

    supabase.auth.getSession().then(({ data: { session } }) => {
      trackUser(session);
      setSession(session);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Check onboarding status + timezone auto-detect
  useEffect(() => {
    if (!session?.user?.id) {
      setOnboardingChecked(true);
      return;
    }

    const run = async () => {
      const uid = session.user.id;
      const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

      const { data: settings } = await supabase
        .from("user_settings")
        .select("onboarding_completed,timezone")
        .eq("user_id", uid)
        .maybeSingle();

      if (settings) {
        setShowOnboarding(!settings.onboarding_completed);
        // Always sync detected timezone if stored value is missing/UTC and device says otherwise.
        if ((!settings.timezone || settings.timezone === "UTC") && detectedTz && detectedTz !== "UTC") {
          await supabase.from("user_settings").update({ timezone: detectedTz }).eq("user_id", uid);
          toast.success(`Часовой пояс определён: ${detectedTz}`, {
            description: "Изменить можно в настройках",
          });
        }
      } else {

        const { count } = await supabase
          .from("transactions")
          .select("id", { count: "exact", head: true })
          .eq("user_id", uid);

        if (count && count > 0) {
          await supabase.from("user_settings").insert({
            user_id: uid,
            onboarding_completed: true,
            timezone: detectedTz,
          });
          setShowOnboarding(false);
        } else {
          await supabase.from("user_settings").insert({
            user_id: uid,
            onboarding_completed: false,
            timezone: detectedTz,
          });
          setShowOnboarding(true);
        }
      }
      setOnboardingChecked(true);
    };

    run();
  }, [session?.user?.id]);

  // Auto-clear recovery mode if user is no longer on /reset-password
  useEffect(() => {
    if (recoveryMode && location.pathname !== "/reset-password") {
      setRecoveryMode(false);
    }
  }, [location.pathname, recoveryMode]);

  // Public routes — always accessible
  if (location.pathname === "/reset-password" || recoveryMode) {
    return <ResetPassword />;
  }
  if (location.pathname.startsWith("/debt-invite/")) {
    return (
      <Routes>
        <Route path="/debt-invite/:token" element={<DebtInvite />} />
      </Routes>
    );
  }

  // OAuth consent must stay on the same URL — after login the same URL renders consent.
  if (location.pathname === "/.lovable/oauth/consent") {
    if (loading) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <div className="animate-pulse text-muted-foreground">Загрузка...</div>
        </div>
      );
    }
    if (!session) return <AuthPage />;
    return <OAuthConsent />;
  }

  if (loading || !onboardingChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Загрузка...</div>
      </div>
    );
  }

  if (!session) return <AuthPage />;

  if (showOnboarding) {
    return <Onboarding userId={session.user.id} onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <Routes>
      <Route path="/" element={<Index />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
