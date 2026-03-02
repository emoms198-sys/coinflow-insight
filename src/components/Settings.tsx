import { motion } from "framer-motion";
import { ArrowLeft, Globe, DollarSign, EyeOff, LogOut } from "lucide-react";
import { useFinance, Currency, Language, Screen } from "@/contexts/FinanceContext";
import { supabase } from "@/integrations/supabase/client";

interface SettingsProps {
  onClose: () => void;
}

const currencies: { value: Currency; label: string }[] = [
  { value: "$", label: "USD ($)" },
  { value: "€", label: "EUR (€)" },
  { value: "₽", label: "RUB (₽)" },
  { value: "£", label: "GBP (£)" },
  { value: "¥", label: "JPY (¥)" },
];

const languages: { value: Language; label: string }[] = [
  { value: "ru", label: "Русский" },
  { value: "en", label: "English" },
];

const screenOptions: { id: Screen; labelRu: string; labelEn: string }[] = [
  { id: "habits", labelRu: "Привычки", labelEn: "Habits" },
  { id: "english", labelRu: "English", labelEn: "English" },
  { id: "diary", labelRu: "Дневник", labelEn: "Diary" },
];

const Settings = ({ onClose }: SettingsProps) => {
  const { currency, setCurrency, language, setLanguage, t, hiddenScreens, toggleScreenVisibility } = useFinance();

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="px-5 pt-12 pb-24 max-w-md mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-xl font-bold text-foreground">{t("Настройки", "Settings")}</h1>
      </div>

      {/* Currency */}
      <div className="card-glass p-4 space-y-3">
        <div className="flex items-center gap-2">
          <DollarSign size={16} className="text-primary" />
          <p className="text-sm font-semibold text-foreground">{t("Валюта", "Currency")}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {currencies.map((c) => (
            <button key={c.value} onClick={() => setCurrency(c.value)}
              className={`py-2 rounded-xl text-xs font-semibold transition-colors ${
                currency === c.value ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* Language */}
      <div className="card-glass p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Globe size={16} className="text-primary" />
          <p className="text-sm font-semibold text-foreground">{t("Язык", "Language")}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {languages.map((l) => (
            <button key={l.value} onClick={() => setLanguage(l.value)}
              className={`py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                language === l.value ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              }`}>
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Screen Visibility */}
      <div className="card-glass p-4 space-y-3">
        <div className="flex items-center gap-2">
          <EyeOff size={16} className="text-primary" />
          <p className="text-sm font-semibold text-foreground">{t("Видимость разделов", "Section Visibility")}</p>
        </div>
        <p className="text-xs text-muted-foreground">{t("Скройте ненужные вкладки", "Hide tabs you don't need")}</p>
        <div className="space-y-2">
          {screenOptions.map((screen) => {
            const isHidden = hiddenScreens.includes(screen.id);
            return (
              <button
                key={screen.id}
                onClick={() => toggleScreenVisibility(screen.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl transition-colors ${
                  isHidden ? "bg-secondary/50 opacity-50" : "bg-secondary"
                }`}
              >
                <span className="text-sm font-medium text-foreground">
                  {t(screen.labelRu, screen.labelEn)}
                </span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg ${
                  isHidden ? "bg-expense/10 text-expense" : "bg-primary/10 text-primary"
                }`}>
                  {isHidden ? t("Скрыто", "Hidden") : t("Видно", "Visible")}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Logout */}
      <button onClick={handleLogout}
        className="w-full flex items-center justify-center gap-2 p-3 bg-expense/10 text-expense rounded-2xl text-sm font-semibold hover:bg-expense/20 transition-colors">
        <LogOut size={16} />
        {t("Выйти из аккаунта", "Log out")}
      </button>
    </div>
  );
};

export default Settings;
