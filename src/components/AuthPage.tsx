import { motion } from "framer-motion";
import { Coins } from "lucide-react";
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
