import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Coins, Calendar, User, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { Session } from "@supabase/supabase-js";

interface InviteInfo {
  id: string;
  amount: number;
  description: string;
  deadline: string | null;
  status: string;
  invite_expires_at: string | null;
  creditor_name: string;
  has_debtor: boolean;
}

const DebtInvite = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [authMode, setAuthMode] = useState<"signup" | "signin">("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!token) return;
    (async () => {
      const { data, error } = await supabase.rpc("get_shared_debt_by_token", { _token: token });
      if (error) {
        setError("Ссылка недействительна или устарела");
      } else if (!data || (Array.isArray(data) && data.length === 0)) {
        setError("Ссылка недействительна, устарела или долг уже принят");
      } else {
        const row = Array.isArray(data) ? data[0] : data;
        setInfo(row as InviteInfo);
      }
      setLoading(false);
    })();
  }, [token]);

  const dailyPayment = info && info.deadline
    ? Math.max(1, Math.ceil((new Date(info.deadline).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : 30;
  const perDay = info ? Math.ceil(info.amount / dailyPayment) : 0;

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    const { error } = await supabase.rpc("accept_shared_debt", { _token: token });
    if (error) {
      toast.error("Не удалось принять долг: " + error.message);
      setAccepting(false);
      return;
    }
    toast.success("Долг принят! Он появится в разделе Финансы.");
    navigate("/");
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: `${window.location.origin}/debt-invite/${token}`,
            data: { full_name: name || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("Аккаунт создан!");
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err: any) {
      toast.error(err.message || "Ошибка авторизации");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="animate-spin text-primary" size={32} />
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="card-glass p-6 max-w-sm w-full text-center space-y-3">
          <AlertCircle size={48} className="mx-auto text-expense" />
          <h2 className="text-lg font-bold text-foreground">Ссылка недействительна</h2>
          <p className="text-sm text-muted-foreground">{error || "Приглашение не найдено"}</p>
          <button onClick={() => navigate("/")} className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold">
            На главную
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-5 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md space-y-4"
      >
        <div className="text-center space-y-1">
          <h1 className="text-2xl font-extrabold text-foreground">Вам предложили долг</h1>
          <p className="text-sm text-muted-foreground">Через приложение Cube</p>
        </div>

        <div className="card-glass-highlight p-6 space-y-4">
          <div className="text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider mb-1">Сумма долга</p>
            <p className="text-5xl font-extrabold text-expense">{info.amount.toLocaleString("ru-RU")} ₽</p>
          </div>

          <div className="space-y-2 pt-2 border-t border-border">
            <div className="flex items-center gap-2 text-sm">
              <User size={14} className="text-muted-foreground" />
              <span className="text-muted-foreground">Кредитор:</span>
              <span className="font-semibold text-foreground">{info.creditor_name}</span>
            </div>
            <div className="flex items-start gap-2 text-sm">
              <Coins size={14} className="text-muted-foreground mt-0.5" />
              <span className="text-muted-foreground">Описание:</span>
              <span className="font-semibold text-foreground flex-1">{info.description}</span>
            </div>
            {info.deadline && (
              <div className="flex items-center gap-2 text-sm">
                <Calendar size={14} className="text-muted-foreground" />
                <span className="text-muted-foreground">Срок:</span>
                <span className="font-semibold text-foreground">
                  {new Date(info.deadline).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
                </span>
              </div>
            )}
          </div>

          <div className="p-3 bg-primary/10 rounded-xl text-center">
            <p className="text-xs text-muted-foreground mb-1">Рекомендую откладывать</p>
            <p className="text-2xl font-bold text-primary">{perDay.toLocaleString("ru-RU")} ₽/день</p>
            <p className="text-[10px] text-muted-foreground mt-1">чтобы погасить в срок</p>
          </div>
        </div>

        {session ? (
          <button
            onClick={handleAccept}
            disabled={accepting}
            className="w-full py-3.5 rounded-2xl bg-primary text-primary-foreground font-bold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {accepting ? <Loader2 size={18} className="animate-spin" /> : <CheckCircle2 size={18} />}
            Принять долг
          </button>
        ) : (
          <div className="card-glass p-4 space-y-3">
            <p className="text-sm font-semibold text-foreground text-center">
              {authMode === "signup" ? "Регистрация в Cube" : "Вход в Cube"}
            </p>
            <form onSubmit={handleAuth} className="space-y-2">
              {authMode === "signup" && (
                <input
                  type="text" placeholder="Ваше имя" value={name} onChange={(e) => setName(e.target.value)}
                  className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
                />
              )}
              <input
                type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
              />
              <input
                type="password" required minLength={6} placeholder="Пароль (мин. 6 символов)" value={password} onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit" disabled={submitting}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50"
              >
                {submitting ? "..." : authMode === "signup" ? "Принять долг и зарегистрироваться" : "Войти"}
              </button>
            </form>
            <button
              onClick={() => setAuthMode(authMode === "signup" ? "signin" : "signup")}
              className="w-full text-xs text-muted-foreground hover:text-foreground"
            >
              {authMode === "signup" ? "Уже есть аккаунт? Войти" : "Нет аккаунта? Зарегистрироваться"}
            </button>
          </div>
        )}

        <p className="text-[10px] text-center text-muted-foreground">
          Cube — приложение для дисциплины, финансов и роста
        </p>
      </motion.div>
    </div>
  );
};

export default DebtInvite;
