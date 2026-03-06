import { motion } from "framer-motion";
import { Coins, Phone } from "lucide-react";
import { lovable } from "@/integrations/lovable";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

const countryCodes = [
  { code: "+7", label: "🇷🇺 +7" },
  { code: "+992", label: "🇹🇯 +992" },
  { code: "+44", label: "🇬🇧 +44" },
];

const AuthPage = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<"main" | "phone" | "otp">("main");
  const [countryCode, setCountryCode] = useState(countryCodes[0].code);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [fullPhone, setFullPhone] = useState("");

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await lovable.auth.signInWithOAuth("google");
      if (result.error) {
        setError("Ошибка входа. Попробуйте ещё раз.");
      }
    } catch {
      setError("Ошибка входа. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async () => {
    if (!phoneNumber.trim()) {
      setError("Введите номер телефона");
      return;
    }
    setLoading(true);
    setError(null);
    const phone = `${countryCode}${phoneNumber.replace(/\D/g, "")}`;
    setFullPhone(phone);
    try {
      const { error } = await supabase.auth.signInWithOtp({ phone });
      if (error) {
        setError(error.message || "Ошибка отправки кода");
      } else {
        setAuthMode("otp");
      }
    } catch {
      setError("Ошибка отправки кода. Попробуйте ещё раз.");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length < 6) {
      setError("Введите 6-значный код");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error } = await supabase.auth.verifyOtp({
        phone: fullPhone,
        token: otp,
        type: "sms",
      });
      if (error) {
        setError(error.message || "Неверный код");
      }
    } catch {
      setError("Ошибка проверки кода. Попробуйте ещё раз.");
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
            <Coins size={32} className="text-primary" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">CoinFlow</h1>
          <p className="text-sm text-muted-foreground">
            Управляйте финансами, привычками и целями
          </p>
        </div>

        {error && (
          <p className="text-sm text-expense bg-expense/10 p-3 rounded-xl">{error}</p>
        )}

        {authMode === "main" && (
          <div className="space-y-3">
            <button
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 p-4 bg-card border border-border rounded-2xl hover:bg-secondary transition-colors disabled:opacity-50"
            >
              <svg width="20" height="20" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              <span className="text-sm font-medium text-foreground">
                {loading ? "Вход..." : "Войти через Google"}
              </span>
            </button>

            <button
              onClick={() => { setAuthMode("phone"); setError(null); }}
              className="w-full flex items-center justify-center gap-3 p-4 bg-card border border-border rounded-2xl hover:bg-secondary transition-colors"
            >
              <Phone size={20} className="text-primary" />
              <span className="text-sm font-medium text-foreground">
                Войти по номеру телефона
              </span>
            </button>
          </div>
        )}

        {authMode === "phone" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="px-3 py-3 bg-card border border-border rounded-xl text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {countryCodes.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                type="tel"
                placeholder="Номер телефона"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="flex-1 px-4 py-3 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <button
              onClick={handleSendOtp}
              disabled={loading}
              className="w-full p-4 bg-primary text-primary-foreground rounded-2xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? "Отправка..." : "Получить код"}
            </button>

            <button
              onClick={() => { setAuthMode("main"); setError(null); }}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Назад
            </button>
          </motion.div>
        )}

        {authMode === "otp" && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              Код отправлен на {fullPhone}
            </p>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Введите 6-значный код"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
              className="w-full px-4 py-3 bg-card border border-border rounded-xl text-center text-lg tracking-widest text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
            />

            <button
              onClick={handleVerifyOtp}
              disabled={loading}
              className="w-full p-4 bg-primary text-primary-foreground rounded-2xl text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? "Проверка..." : "Подтвердить"}
            </button>

            <button
              onClick={() => { setAuthMode("phone"); setOtp(""); setError(null); }}
              className="text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Изменить номер
            </button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
};

export default AuthPage;
