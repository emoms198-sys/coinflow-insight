import { motion } from "framer-motion";
import { Box, ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Mode = "login" | "signup" | "forgot";

const AuthPage = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async () => {
    setError(null);
    setInfo(null);
    if (!email.trim()) {
      setError("Введите email");
      return;
    }
    if (mode !== "forgot" && !password.trim()) {
      setError("Введите пароль");
      return;
    }
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        });
        if (error) setError(error.message);
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) setError(error.message);
        else setInfo("Письмо для сброса пароля отправлено. Проверьте почту.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) setError(error.message);
      }
    } catch {
      setError("Произошла ошибка. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-5">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm space-y-8 text-center"
      >
        <div className="space-y-3">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <Box size={32} className="text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Cube</h1>
          <p className="text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Восстановление пароля"
              : "Твой личный коуч, бухгалтер и тренер"}
          </p>
        </div>

        {error && <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-xl">{error}</p>}
        {info && <p className="text-sm text-primary bg-primary/10 p-3 rounded-xl">{info}</p>}

        <div className="space-y-4">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full px-4 py-3 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
          />
          {mode !== "forgot" && (
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Пароль"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                className="w-full px-4 py-3 pr-12 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 transition-colors"
                style={{ color: showPassword ? "hsl(142 71% 45%)" : "hsl(var(--muted-foreground))" }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={loading}
            className="w-full p-4 bg-primary text-primary-foreground rounded-2xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {loading
              ? "Загрузка..."
              : mode === "login"
              ? "Войти"
              : mode === "signup"
              ? "Зарегистрироваться"
              : "Отправить ссылку"}
          </button>

          {mode === "login" && (
            <button onClick={() => switchMode("forgot")} className="block w-full text-xs text-muted-foreground hover:text-foreground transition-colors">
              Забыли пароль?
            </button>
          )}

          {mode !== "forgot" ? (
            <button
              onClick={() => switchMode(mode === "login" ? "signup" : "login")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {mode === "login" ? "Нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
            </button>
          ) : (
            <button
              onClick={() => switchMode("login")}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors inline-flex items-center gap-1"
            >
              <ArrowLeft size={14} /> Назад к входу
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};

export default AuthPage;
