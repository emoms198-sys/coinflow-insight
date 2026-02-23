import { motion } from "framer-motion";
import { ArrowLeft, Globe, DollarSign } from "lucide-react";
import { useFinance, Currency, Language } from "@/contexts/FinanceContext";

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

const Settings = ({ onClose }: SettingsProps) => {
  const { currency, setCurrency, language, setLanguage, t } = useFinance();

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
    </div>
  );
};

export default Settings;
