import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Box, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

const ResetPassword = () => {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  useEffect(() => {
    // Supabase puts recovery tokens in the URL hash and exchanges them automatically.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" || event === "SIGNED_IN") {
        setReady(true);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async () => {
    setError(null);
    if (password.length < 6) {
      setError("Пароль должен быть не менее 6 символов");
      return;
    }
    if (password !== confirm) {
      setError("Пароли не совпадают");
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setInfo("Пароль обновлён. Открываем ваш аккаунт...");
    // Hard reload to clear recovery state in App Gate and restore the normal session view.
    setTimeout(() => { window.location.replace("/"); }, 800);
  };


  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-5">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm space-y-6 text-center">
        <div className="space-y-3">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
          <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto">
            <Box size={32} className="text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Новый пароль</h1>
          <p className="text-sm text-muted-foreground">Введите новый пароль для вашего аккаунта</p>
        </div>

        {error && <p className="text-sm text-destructive bg-destructive/10 p-3 rounded-xl">{error}</p>}
        {info && <p className="text-sm text-primary bg-primary/10 p-3 rounded-xl">{info}</p>}

        {!ready ? (
          <p className="text-sm text-muted-foreground">Проверка ссылки восстановления...</p>
        ) : (
          <div className="space-y-4">
            <div className="relative">
              <input type={showPassword ? "text" : "password"} placeholder="Новый пароль" value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 pr-12 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              <button type="button" onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 transition-colors"
                style={{ color: showPassword ? "hsl(142 71% 45%)" : "hsl(var(--muted-foreground))" }}>
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <div className="relative">
              <input type={showConfirm ? "text" : "password"} placeholder="Повторите пароль" value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
                className="w-full px-4 py-3 pr-12 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
              <button type="button" onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? "Скрыть пароль" : "Показать пароль"}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 transition-colors"
                style={{ color: showConfirm ? "hsl(142 71% 45%)" : "hsl(var(--muted-foreground))" }}>
                {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <button onClick={handleSubmit} disabled={loading}
              className="w-full p-4 bg-primary text-primary-foreground rounded-2xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50">
              {loading ? "Сохранение..." : "Сохранить пароль"}
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
};

export default ResetPassword;
