import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, Globe, DollarSign, EyeOff, LogOut, Palette, Download, Send, Clock, PlayCircle, RefreshCw } from "lucide-react";
import { useFinance, Currency, Language, Screen, AppTheme } from "@/contexts/FinanceContext";
import { supabase } from "@/integrations/supabase/client";
import { downloadAllCsvAsZip } from "@/lib/csvExport";
import { toast } from "sonner";

interface SettingsProps {
  onClose: () => void;
}

const currencies: { value: Currency; label: string }[] = [
  { value: "$", label: "USD ($)" },
  { value: "€", label: "EUR (€)" },
  { value: "₽", label: "RUB (₽)" },
  { value: "£", label: "GBP (£)" },
  { value: "¥", label: "JPY (¥)" },
  { value: "SM", label: "TJS (SM)" },
];

const languages: { value: Language; label: string }[] = [
  { value: "ru", label: "Русский" },
  { value: "en", label: "English" },
];

const screenOptions: { id: Screen; labelRu: string; labelEn: string }[] = [
  { id: "habits", labelRu: "Привычки", labelEn: "Habits" },
  { id: "english", labelRu: "English", labelEn: "English" },
  { id: "diary", labelRu: "Дневник", labelEn: "Diary" },
  { id: "ai_chat", labelRu: "AI Чат", labelEn: "AI Chat" },
  { id: "chats", labelRu: "Чаты", labelEn: "Chats" },
];

const TELEGRAM_BOT_USERNAME = "cubetracker_bot";

const themeOptions: { value: AppTheme; labelRu: string; labelEn: string; color: string }[] = [
  { value: "dark", labelRu: "Тёмный", labelEn: "Dark", color: "hsl(220, 15%, 10%)" },
  { value: "light", labelRu: "Светлый", labelEn: "Light", color: "hsl(0, 0%, 95%)" },
  { value: "purple", labelRu: "Фиолетовый", labelEn: "Purple", color: "hsl(270, 70%, 60%)" },
  { value: "blue", labelRu: "Синий", labelEn: "Blue", color: "hsl(220, 80%, 55%)" },
  { value: "cyan", labelRu: "Голубой", labelEn: "Cyan", color: "hsl(195, 85%, 50%)" },
  { value: "glass", labelRu: "Liquid Glass", labelEn: "Liquid Glass", color: "linear-gradient(135deg, hsl(210 80% 70%), hsl(280 70% 70%))" },
];

const Settings = ({ onClose }: SettingsProps) => {
  const { currency, setCurrency, language, setLanguage, t, hiddenScreens, toggleScreenVisibility, theme, setTheme, transactions, debts, habits, habitCategories, diaryEntries, learnedWords, categoryLabels } = useFinance();
  const [telegramConnected, setTelegramConnected] = useState(false);
  const [telegramLoading, setTelegramLoading] = useState(false);
  const [timezone, setTimezoneState] = useState<string>(() => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const detectedTz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

  // Common timezones offered in the picker (always includes the detected one)
  const commonTimezones = Array.from(new Set([
    detectedTz,
    "UTC",
    "Europe/London", "Europe/Berlin", "Europe/Moscow", "Europe/Kyiv", "Europe/Istanbul",
    "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
    "America/Sao_Paulo",
    "Asia/Dubai", "Asia/Tbilisi", "Asia/Yekaterinburg", "Asia/Almaty", "Asia/Tashkent",
    "Asia/Bangkok", "Asia/Shanghai", "Asia/Tokyo", "Asia/Seoul",
    "Australia/Sydney",
  ])).sort();

  const refreshTelegramStatus = useCallback(async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const [{ data: profile }, { data: settings }] = await Promise.all([
      supabase
        .from("profiles")
        .select("telegram_chat_id")
        .eq("id", u.user.id)
        .maybeSingle(),
      supabase
        .from("user_settings")
        .select("timezone")
        .eq("user_id", u.user.id)
        .maybeSingle(),
    ]);
    const connected = !!profile?.telegram_chat_id;
    setTelegramConnected(connected);
    if (settings?.timezone) setTimezoneState(settings.timezone);
    return { userId: u.user.id, connected };
  }, []);

  useEffect(() => {
    if (telegramConnected) return;

    let stopped = false;
    let poll: ReturnType<typeof setInterval> | null = null;

    const checkProfile = async () => {
      const res = await refreshTelegramStatus();
      if (!stopped && res?.connected && poll) {
        clearInterval(poll);
        poll = null;
      }
    };

    checkProfile();
    poll = setInterval(checkProfile, 3000);

    return () => {
      stopped = true;
      if (poll) clearInterval(poll);
    };
  }, [refreshTelegramStatus, telegramConnected]);

  const handleCheckConnection = async () => {
    const res = await refreshTelegramStatus();
    if (res?.connected) toast.success(t("Telegram подключён", "Telegram connected"));
    else toast.info(t("Telegram не подключён", "Telegram not connected"));
  };

  const handleTimezoneChange = async (tz: string) => {
    setTimezoneState(tz);
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const [{ error: sErr }, { error: pErr }] = await Promise.all([
      supabase.from("user_settings").update({ timezone: tz }).eq("user_id", u.user.id),
      supabase.from("profiles").upsert({ id: u.user.id, timezone: tz }, { onConflict: "id" }),
    ]);
    if (sErr || pErr) toast.error((sErr || pErr)!.message);
    else toast.success(t("Часовой пояс обновлён", "Timezone updated"));
  };

  const handleTestNotification = async () => {
    const { data, error } = await supabase.functions.invoke("habit-reminder-cron", {
      body: { force_test: true },
    });
    if (error || (data as any)?.ok === false) {
      const msg = (data as any)?.error || error?.message || t("Не удалось отправить", "Failed to send");
      toast.error(msg);
    } else {
      toast.success(t("Тестовое уведомление отправлено", "Test notification sent"));
    }
  };

  const handleConnectTelegram = async () => {
    setTelegramLoading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) {
        toast.error(t("Сначала войдите в аккаунт", "Sign in first"));
        return;
      }

      const { error } = await supabase
        .from("profiles")
        .upsert({ id: u.user.id }, { onConflict: "id" });

      if (error) {
        toast.error(t("Не удалось подготовить профиль", "Failed to prepare profile"));
        return;
      }

      const telegramUrl = `https://t.me/${TELEGRAM_BOT_USERNAME}?start=${encodeURIComponent(u.user.id)}`;
      window.open(telegramUrl, "_blank");
      toast.success(t("Откройте бота и нажмите Start", "Open the bot and press Start"));
    } finally {
      setTelegramLoading(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ telegram_chat_id: null })
      .eq("id", u.user.id);
    if (profileError) { toast.error(profileError.message); return; }
    await supabase.functions.invoke("telegram-link", { body: { action: "disconnect" } });
    setTelegramConnected(false);
    toast.success(t("Telegram отключён", "Telegram disconnected"));
  };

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

      {/* Theme */}
      <div className="card-glass p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Palette size={16} className="text-primary" />
          <p className="text-sm font-semibold text-foreground">{t("Тема оформления", "App Theme")}</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {themeOptions.map((th) => (
            <button key={th.value} onClick={() => setTheme(th.value)}
              className={`flex flex-col items-center gap-1.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                theme === th.value ? "bg-primary/20 ring-2 ring-primary" : "bg-secondary"
              }`}>
              <div className="w-6 h-6 rounded-full border-2 border-border" style={{ background: th.color }} />
              <span className="text-muted-foreground text-[10px]">{t(th.labelRu, th.labelEn)}</span>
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

      {/* Timezone */}
      <div className="card-glass p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Clock size={16} className="text-primary" />
          <p className="text-sm font-semibold text-foreground">{t("Часовой пояс", "Timezone")}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("Используется для напоминаний и Telegram уведомлений", "Used for reminders and Telegram notifications")}
        </p>
        <div className="text-xs text-muted-foreground">
          {t("Определён автоматически:", "Auto-detected:")} <span className="text-foreground font-semibold">{detectedTz}</span>
        </div>
        <select
          value={timezone}
          onChange={(e) => handleTimezoneChange(e.target.value)}
          className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
        >
          {commonTimezones.map((tz) => (
            <option key={tz} value={tz}>{tz}</option>
          ))}
          {!commonTimezones.includes(timezone) && <option value={timezone}>{timezone}</option>}
        </select>
        {timezone !== detectedTz && (
          <button
            onClick={() => handleTimezoneChange(detectedTz)}
            className="w-full py-2 rounded-xl text-xs font-semibold bg-secondary text-primary hover:bg-secondary/70 transition-colors"
          >
            {t("Использовать определённый автоматически", "Use auto-detected")}
          </button>
        )}
      </div>

      {/* Telegram */}
      <div className="card-glass p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Send size={16} className="text-primary" />
          <p className="text-sm font-semibold text-foreground">{t("Telegram уведомления", "Telegram notifications")}</p>
        </div>
        <p className="text-xs text-muted-foreground">
          {t("Напоминания через @cubetracker_bot", "Reminders via @cubetracker_bot")}
        </p>
        <div className={`text-xs font-semibold px-3 py-2 rounded-xl ${telegramConnected ? "bg-primary/10 text-primary" : "bg-expense/10 text-expense"}`}>
          {telegramConnected ? t("✅ Telegram подключён", "✅ Telegram connected") : t("🔴 Telegram не подключен", "🔴 Telegram not connected")}
        </div>
        {telegramConnected ? (
          <button
            onClick={handleDisconnectTelegram}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-secondary text-foreground hover:bg-secondary/70 transition-colors"
          >
            {t("Отключить Telegram", "Disconnect Telegram")}
          </button>
        ) : (
          <button
            onClick={handleConnectTelegram}
            disabled={telegramLoading}
            className="w-full py-2.5 rounded-xl text-sm font-semibold bg-primary text-primary-foreground flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Send size={14} />
            {telegramLoading ? t("Загрузка...", "Loading...") : t("Подключить Telegram", "Connect Telegram")}
          </button>
        )}
        <button
          onClick={handleCheckConnection}
          className="w-full py-2 rounded-xl text-xs font-semibold bg-secondary text-primary hover:bg-secondary/70 transition-colors flex items-center justify-center gap-2"
        >
          <RefreshCw size={12} />
          {t("Проверить подключение", "Check connection")}
        </button>
        {telegramConnected && (
          <button
            onClick={handleTestNotification}
            className="w-full py-2 rounded-xl text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 transition-colors flex items-center justify-center gap-2"
          >
            <Send size={12} />
            {t("Отправить тестовое уведомление", "Send test notification")}
          </button>
        )}
      </div>

      {/* Export All Data */}
      <button
        onClick={() => {
          const financeSections = {
            filename: "finances.csv",
            headers: [t("Дата", "Date"), t("Тип", "Type"), t("Категория", "Category"), t("Сумма", "Amount"), t("Описание", "Description")],
            rows: transactions.map((tx) => [
              tx.date,
              tx.type === "income" ? t("Доход", "Income") : t("Расход", "Expense"),
              categoryLabels[tx.category] || tx.category,
              tx.amount,
              tx.title,
            ]),
          };
          const habitSections = {
            filename: "habits.csv",
            headers: [t("Название", "Name"), t("Категория", "Category"), t("Даты выполнения", "Completed Dates"), t("Статус", "Status")],
            rows: habits.map((h) => {
              const cat = habitCategories.find((c) => c.id === h.categoryId);
              return [h.title, cat?.name || "", h.completedDates.join("; "), h.completedDates.length > 0 ? t("Активна", "Active") : t("Нет данных", "No data")];
            }),
          };
          const diarySections = {
            filename: "diary.csv",
            headers: [t("Дата", "Date"), t("Текст", "Text"), t("Тип", "Type"), t("Выполнено", "Completed")],
            rows: diaryEntries.map((e) => [
              new Date(e.date).toLocaleString(),
              e.text,
              e.entryType === "task" ? t("Задача", "Task") : t("Заметка", "Note"),
              e.entryType === "task" ? (e.completed ? t("Да", "Yes") : t("Нет", "No")) : "",
            ]),
          };
          const wordsSections = {
            filename: "english_words.csv",
            headers: [t("Слово", "Word"), t("Выучено", "Learned")],
            rows: learnedWords.map((w) => [w, t("Да", "Yes")]),
          };
          downloadAllCsvAsZip([financeSections, habitSections, diarySections, wordsSections]);
        }}
        className="w-full flex items-center justify-center gap-2 p-3 bg-primary/10 text-primary rounded-2xl text-sm font-semibold hover:bg-primary/20 transition-colors"
      >
        <Download size={16} />
        {t("Экспорт всех данных (ZIP)", "Export all data (ZIP)")}
      </button>

      {/* Replay onboarding */}
      <button
        onClick={async () => {
          const { data: u } = await supabase.auth.getUser();
          if (!u?.user) return;
          const { error } = await supabase
            .from("user_settings")
            .update({ onboarding_completed: false })
            .eq("user_id", u.user.id);
          if (error) { toast.error(error.message); return; }
          toast.success(t("Обучение запущено", "Onboarding restarted"));
          window.location.reload();
        }}
        className="w-full flex items-center justify-center gap-2 p-3 bg-primary/10 text-primary rounded-2xl text-sm font-semibold hover:bg-primary/20 transition-colors">
        <PlayCircle size={16} />
        {t("Повторить обучение", "Replay onboarding")}
      </button>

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
