import { useEffect, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Users, Link as LinkIcon, Copy, Send, X, CheckCircle2, XCircle, Archive, Clock, Trash2, Ban, ChevronDown, CalendarDays, Wallet, History } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface SharedDebt {
  id: string;
  creditor_user_id: string;
  debtor_user_id: string | null;
  amount: number;
  paid_amount: number;
  description: string;
  deadline: string | null;
  status: "active" | "pending_confirmation" | "completed" | "revoked";
  invite_token: string | null;
  invite_expires_at: string | null;
  closed_at: string | null;
  created_at: string;
}

interface DebtPayment {
  id: string;
  debt_id: string;
  amount: number;
  comment: string | null;
  status: "pending" | "confirmed" | "rejected";
  created_at: string;
  confirmed_at: string | null;
}

const APP_URL = "https://cubetracer.com";

const SharedDebts = () => {
  const [uid, setUid] = useState<string | null>(null);
  const [debts, setDebts] = useState<SharedDebt[]>([]);
  const [payments, setPayments] = useState<DebtPayment[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [expanded, setExpanded] = useState(true);
  const [partialPayDebt, setPartialPayDebt] = useState<SharedDebt | null>(null);
  const [partialAmount, setPartialAmount] = useState("");
  const [partialComment, setPartialComment] = useState("");
  const [partialSaving, setPartialSaving] = useState(false);
  const [historyOpen, setHistoryOpen] = useState<Record<string, boolean>>({});
  const [desc, setDesc] = useState("");
  const [amount, setAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [sendLink, setSendLink] = useState(true);
  const [saving, setSaving] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data: sess } = await supabase.auth.getUser();
    const userId = sess.user?.id;
    if (!userId) return;
    setUid(userId);
    const { data } = await supabase
      .from("shared_debts")
      .select("*")
      .or(`creditor_user_id.eq.${userId},debtor_user_id.eq.${userId}`)
      .order("created_at", { ascending: false });
    if (data) {
      setDebts(data as SharedDebt[]);
      const ids = (data as SharedDebt[]).map((d) => d.id);
      if (ids.length > 0) {
        const { data: pays } = await supabase
          .from("debt_payments").select("*").in("debt_id", ids)
          .order("created_at", { ascending: false });
        if (pays) setPayments(pays as DebtPayment[]);
      } else {
        setPayments([]);
      }
    }
  }, []);


  useEffect(() => { load(); }, [load]);

  // Realtime updates
  useEffect(() => {
    if (!uid) return;
    const ch = supabase
      .channel("shared_debts_" + uid)
      .on("postgres_changes", { event: "*", schema: "public", table: "shared_debts" }, () => load())
      .on("postgres_changes", { event: "*", schema: "public", table: "debt_payments" }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [uid, load]);


  const handleAdd = async () => {
    if (!desc.trim() || !amount || Number(amount) <= 0 || !uid) return;
    setSaving(true);
    const payload: any = {
      creditor_user_id: uid,
      amount: Number(amount),
      description: desc.trim(),
      deadline: deadline || null,
      status: "active",
    };
    if (!sendLink) payload.invite_token = null;
    const { error } = await supabase.from("shared_debts").insert(payload);
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(sendLink ? "Долг создан! Отправьте ссылку должнику." : "Долг создан.");
    setDesc(""); setAmount(""); setDeadline(""); setShowAdd(false);
    load();
  };

  const inviteUrl = (token: string) => `${APP_URL}/debt-invite/${token}`;

  const copyLink = (token: string) => {
    navigator.clipboard.writeText(inviteUrl(token));
    toast.success("Ссылка скопирована!");
  };

  const sendToTelegram = (token: string, desc: string, amount: number) => {
    const text = `Привет! Отправляю тебе долг через приложение Cube:\n\n${desc}\nСумма: ${amount} ₽\n\nОткрой ссылку, чтобы принять: ${inviteUrl(token)}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(inviteUrl(token))}&text=${encodeURIComponent(text)}`, "_blank");
  };

  const revokeInvite = async (id: string) => {
    if (!confirm("Отозвать ссылку? Должник больше не сможет её открыть.")) return;
    await supabase.from("shared_debts").update({ status: "revoked", invite_token: null }).eq("id", id);
    toast.success("Ссылка отозвана");
    load();
  };

  const deleteDebt = async (id: string) => {
    if (!confirm("Удалить долг?")) return;
    await supabase.from("shared_debts").delete().eq("id", id);
    load();
  };

  const markPaid = async (id: string) => {
    if (!confirm("Отметить долг как погашенный? Кредитор должен подтвердить.")) return;
    const { error } = await supabase.from("shared_debts").update({ status: "pending_confirmation" }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    await supabase.functions.invoke("shared-debt-notify", { body: { debtId: id, event: "marked_paid" } });
    toast.success("Отправлено кредитору на подтверждение");
    load();
  };

  const openPartialPay = (d: SharedDebt) => {
    setPartialPayDebt(d);
    setPartialAmount("");
    setPartialComment("");
  };

  const submitPartialPay = async () => {
    if (!partialPayDebt) return;
    const value = Number(partialAmount);
    if (!value || value <= 0) { toast.error("Введите сумму больше 0"); return; }
    const remaining = Math.max(0, Number(partialPayDebt.amount) - Number(partialPayDebt.paid_amount || 0));
    if (value > remaining) { toast.error(`Максимум ${remaining.toLocaleString("ru-RU")} ₽`); return; }
    setPartialSaving(true);
    const { data: inserted, error } = await supabase.from("debt_payments").insert({
      debt_id: partialPayDebt.id,
      amount: value,
      comment: partialComment.trim() || null,
      status: "pending",
    }).select().single();
    if (error || !inserted) {
      setPartialSaving(false);
      toast.error(error?.message || "Не удалось создать выплату");
      return;
    }
    await supabase.functions.invoke("shared-debt-notify", {
      body: { debtId: partialPayDebt.id, event: "partial_payment_requested", paymentId: inserted.id },
    });
    setPartialSaving(false);
    setPartialPayDebt(null);
    setPartialAmount("");
    setPartialComment("");
    toast.success("Выплата отправлена кредитору на подтверждение");
    load();
  };


  const confirmPartial = async (payment: DebtPayment, debt: SharedDebt) => {
    const newPaid = Math.min(Number(debt.amount), Number(debt.paid_amount || 0) + Number(payment.amount));
    const fullyPaid = newPaid >= Number(debt.amount);
    const { error: e1 } = await supabase.from("debt_payments")
      .update({ status: "confirmed", confirmed_at: new Date().toISOString() })
      .eq("id", payment.id);
    if (e1) { toast.error(e1.message); return; }
    const { error: e2 } = await supabase.from("shared_debts")
      .update({ paid_amount: newPaid, ...(fullyPaid ? { status: "pending_confirmation" } : {}) })
      .eq("id", debt.id);
    if (e2) { toast.error(e2.message); return; }
    await supabase.functions.invoke("shared-debt-notify", {
      body: { debtId: debt.id, event: "partial_payment_confirmed", paymentId: payment.id },
    });
    toast.success(fullyPaid ? "🎉 Долг полностью выплачен!" : "Выплата подтверждена");
    load();
  };

  const rejectPartial = async (payment: DebtPayment, debt: SharedDebt) => {
    const { error } = await supabase.from("debt_payments")
      .update({ status: "rejected", confirmed_at: new Date().toISOString() })
      .eq("id", payment.id);
    if (error) { toast.error(error.message); return; }
    await supabase.functions.invoke("shared-debt-notify", {
      body: { debtId: debt.id, event: "partial_payment_rejected", paymentId: payment.id },
    });
    toast.success("Выплата отклонена");
    load();
  };


  const confirmPayment = async (id: string) => {
    const { error } = await supabase.from("shared_debts").update({
      status: "completed", closed_at: new Date().toISOString(),
    }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    await supabase.functions.invoke("shared-debt-notify", { body: { debtId: id, event: "confirmed" } });
    toast.success("🎉 Долг закрыт!");
    load();
  };

  const rejectPayment = async (id: string) => {
    const { error } = await supabase.from("shared_debts").update({ status: "active" }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    await supabase.functions.invoke("shared-debt-notify", { body: { debtId: id, event: "rejected" } });
    toast.success("Долг возвращён в активные");
    load();
  };

  const statusLabel = (d: SharedDebt) => {
    if (d.status === "completed") return { text: "Закрыт", color: "text-income" };
    if (d.status === "revoked") return { text: "Отозван", color: "text-muted-foreground" };
    if (d.status === "pending_confirmation") return { text: "Ожидает подтверждения", color: "text-warning" };
    if (!d.debtor_user_id) return { text: "Ожидает регистрации должника", color: "text-warning" };
    return { text: "Активен", color: "text-primary" };
  };

  const active = debts.filter(d => d.status === "active" || d.status === "pending_confirmation");
  const archived = debts.filter(d => d.status === "completed" || d.status === "revoked");

  const totalOwedToMe = active
    .filter((d) => d.creditor_user_id === uid)
    .reduce((s, d) => s + Math.max(0, Number(d.amount) - Number(d.paid_amount || 0)), 0);
  const totalIOwe = active
    .filter((d) => d.debtor_user_id === uid)
    .reduce((s, d) => s + Math.max(0, Number(d.amount) - Number(d.paid_amount || 0)), 0);

  return (
    <div className="space-y-3">
      {/* Prominent banner */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full card-glass p-3.5 flex items-center justify-between border border-primary/30 bg-primary/5 hover:bg-primary/10 transition-colors"
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary/20 flex items-center justify-center">
            <Users size={18} className="text-primary" />
          </div>
          <div className="text-left">
            <p className="text-sm font-bold text-foreground">Социальные долги</p>
            <p className="text-[11px] text-muted-foreground">
              {active.length > 0
                ? `${active.length} активных · мне ${totalOwedToMe.toLocaleString("ru-RU")} ₽ · я ${totalIOwe.toLocaleString("ru-RU")} ₽`
                : "Разделите долги с друзьями"}
            </p>
          </div>
        </div>
        <motion.div animate={{ rotate: expanded ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown size={16} className="text-muted-foreground" />
        </motion.div>
      </button>

      <AnimatePresence>
        {expanded && (
      <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden">
      <div className="flex justify-end">
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="text-xs font-semibold text-primary"
        >
          {showAdd ? "Отмена" : "+ Добавить"}
        </button>
      </div>

      <AnimatePresence>
        {showAdd && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="card-glass p-4 space-y-2.5"
          >
            <input
              value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Описание (за что долг)"
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
            />
            <input
              type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Сумма ₽"
              className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
            />
            <div>
              <label className="text-[10px] text-muted-foreground mb-1 block">Срок (необязательно)</label>
              <input
                type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)}
                className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <label className="flex items-center gap-2 p-2 bg-secondary rounded-xl cursor-pointer">
              <input
                type="checkbox" checked={sendLink} onChange={(e) => setSendLink(e.target.checked)}
                className="w-4 h-4 accent-primary"
              />
              <span className="text-xs text-foreground">Отправить должнику ссылку-приглашение</span>
            </label>
            <button
              onClick={handleAdd} disabled={saving}
              className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold disabled:opacity-50"
            >
              {saving ? "..." : "Создать долг"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {active.map((d) => {
        const isCreditor = d.creditor_user_id === uid;
        const st = statusLabel(d);
        return (
          <motion.div key={d.id} layout className="card-glass p-3 space-y-2 border border-primary/20">
            {/* Creditor: yellow banner for pending partial payments */}
            {isCreditor && payments.filter((p) => p.debt_id === d.id && p.status === "pending").map((p) => (
              <div key={p.id} className="-mx-3 -mt-3 mb-1 px-3 py-2 bg-warning/15 border-b border-warning/30 rounded-t-2xl space-y-1.5">
                <p className="text-[11px] font-semibold text-foreground">
                  💸 Должник вернул <span className="text-income">{Number(p.amount).toLocaleString("ru-RU")} ₽</span> — подтвердить?
                </p>
                {p.comment && <p className="text-[10px] text-muted-foreground italic">«{p.comment}»</p>}
                <div className="flex gap-1.5">
                  <button onClick={() => confirmPartial(p, d)}
                    className="flex-1 py-1.5 rounded-lg bg-income text-white text-[11px] font-semibold flex items-center justify-center gap-1">
                    <CheckCircle2 size={12} /> Подтвердить
                  </button>
                  <button onClick={() => rejectPartial(p, d)}
                    className="flex-1 py-1.5 rounded-lg bg-secondary text-muted-foreground text-[11px] font-semibold flex items-center justify-center gap-1">
                    <XCircle size={12} /> Отклонить
                  </button>
                </div>
              </div>
            ))}

            <div className="flex items-start justify-between gap-2">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold uppercase">
                    {isCreditor ? "Мне должны" : "Я должен"}
                  </span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">Совместный</span>
                </div>
                <p className="text-sm font-semibold text-foreground truncate">{d.description}</p>
                <p className={`text-[11px] font-semibold ${st.color}`}>{st.text}</p>
              </div>
              <div className="text-right">
                <p className="text-base font-extrabold text-expense">{Number(d.amount).toLocaleString("ru-RU")} ₽</p>
                {Number(d.paid_amount || 0) > 0 && (
                  <p className="text-[10px] text-income">Оплачено: {Number(d.paid_amount).toLocaleString("ru-RU")} ₽</p>
                )}
                {d.deadline && (
                  <p className="text-[10px] text-muted-foreground flex items-center justify-end gap-1">
                    <CalendarDays size={10} /> до {new Date(d.deadline).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                  </p>
                )}
              </div>
            </div>

            {/* Progress + daily payment (like regular debts/goals) */}
            {(() => {
              const remaining = Math.max(0, Number(d.amount) - Number(d.paid_amount || 0));
              const progress = Number(d.amount) > 0 ? (Number(d.paid_amount || 0) / Number(d.amount)) * 100 : 0;
              const daysLeft = d.deadline
                ? Math.max(1, Math.ceil((new Date(d.deadline).getTime() - Date.now()) / 86400000))
                : null;
              const dailyPayment = daysLeft && remaining > 0 ? Math.round(remaining / daysLeft) : 0;
              const showDebtorPay = !isCreditor && d.status === "active" && remaining > 0;
              return (
                <>
                  {Number(d.amount) > 0 && (
                    <>
                      <div className="flex justify-between text-[11px] text-muted-foreground">
                        <span>Осталось: {remaining.toLocaleString("ru-RU")} ₽</span>
                        <span>{progress.toFixed(0)}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-income rounded-full transition-all" style={{ width: `${progress}%` }} />
                      </div>
                      {d.deadline && dailyPayment > 0 && (
                        <p className="text-[10px] text-muted-foreground text-right">
                          Рекомендую: {dailyPayment.toLocaleString("ru-RU")} ₽/день
                        </p>
                      )}
                    </>
                  )}

                  {showDebtorPay && (
                    <div className="pt-1 space-y-1.5">
                      <div className="flex gap-2">
                        <button
                          onClick={() => partialPayDebt?.id === d.id ? setPartialPayDebt(null) : openPartialPay(d)}
                          className={`flex-1 py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors ${
                            partialPayDebt?.id === d.id ? "bg-income text-white" : "bg-income/15 text-income"
                          }`}
                        >
                          <Wallet size={12} /> Отдал часть
                        </button>
                        <button
                          onClick={() => markPaid(d.id)}
                          className="flex-1 py-2 rounded-xl bg-primary/15 text-primary text-[11px] font-semibold flex items-center justify-center gap-1"
                        >
                          <CheckCircle2 size={12} /> Погасил долг
                        </button>
                      </div>
                      <AnimatePresence>
                        {partialPayDebt?.id === d.id && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden space-y-1.5"
                          >
                            <input
                              type="number" autoFocus value={partialAmount} onChange={(e) => setPartialAmount(e.target.value)}
                              placeholder={`Сумма ₽ (макс ${remaining.toLocaleString("ru-RU")})`}
                              className="w-full bg-secondary text-foreground text-xs rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
                            />
                            <input
                              type="text" value={partialComment} onChange={(e) => setPartialComment(e.target.value)}
                              placeholder="Комментарий (необязательно)" maxLength={200}
                              className="w-full bg-secondary text-foreground text-xs rounded-xl px-3 py-2 outline-none focus:ring-1 focus:ring-primary"
                            />
                            <button
                              onClick={submitPartialPay} disabled={partialSaving}
                              className="w-full py-2 rounded-xl bg-primary text-primary-foreground text-[11px] font-semibold disabled:opacity-50 flex items-center justify-center gap-1"
                            >
                              <Send size={12} /> {partialSaving ? "Отправка..." : "Отправить"}
                            </button>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}

                  {!isCreditor && d.status === "active" && payments.some((p) => p.debt_id === d.id && p.status === "pending") && (
                    <div className="text-[11px] text-warning text-center py-1.5 flex items-center justify-center gap-1 bg-warning/10 rounded-lg">
                      <Clock size={12} /> Ожидает подтверждения кредитора
                    </div>
                  )}

                  {!isCreditor && d.status === "pending_confirmation" && (
                    <div className="text-[11px] text-warning text-center py-1 flex items-center justify-center gap-1">
                      <Clock size={12} /> Ждём подтверждения кредитора
                    </div>
                  )}

                  {/* Payment history */}
                  {(() => {
                    const debtPayments = payments.filter((p) => p.debt_id === d.id);
                    if (debtPayments.length === 0) return null;
                    const open = historyOpen[d.id];
                    return (
                      <div className="pt-1.5 border-t border-border/50 space-y-1.5">
                        <button
                          onClick={() => setHistoryOpen((h) => ({ ...h, [d.id]: !h[d.id] }))}
                          className="w-full text-[10px] text-muted-foreground flex items-center justify-center gap-1 py-1"
                        >
                          <History size={10} /> История выплат ({debtPayments.length}) {open ? "▲" : "▼"}
                        </button>

                        <AnimatePresence>
                          {open && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-1 overflow-hidden">
                              {debtPayments.map((p) => {
                                const stColor = p.status === "confirmed" ? "text-income" : p.status === "rejected" ? "text-expense" : "text-warning";
                                const stText = p.status === "confirmed" ? "✅ подтверждена" : p.status === "rejected" ? "❌ отклонена" : "⏳ ожидает";
                                return (
                                  <div key={p.id} className="flex justify-between items-center text-[10px] bg-secondary/50 rounded-lg px-2 py-1.5">
                                    <div className="min-w-0 flex-1">
                                      <p className="text-foreground font-semibold">{Number(p.amount).toLocaleString("ru-RU")} ₽ <span className={`font-normal ${stColor}`}>{stText}</span></p>
                                      {p.comment && <p className="text-muted-foreground italic truncate">«{p.comment}»</p>}
                                    </div>
                                    <span className="text-muted-foreground ml-2 whitespace-nowrap">
                                      {new Date(p.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "short" })}
                                    </span>
                                  </div>
                                );
                              })}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })()}

                </>
              );
            })()}

            {/* Creditor: invite share */}
            {isCreditor && d.status === "active" && !d.debtor_user_id && d.invite_token && (
              <div className="space-y-1.5 pt-1">
                <div className="flex gap-1.5">
                  <button onClick={() => copyLink(d.invite_token!)}
                    className="flex-1 py-2 rounded-xl bg-secondary text-foreground text-[11px] font-semibold flex items-center justify-center gap-1">
                    <Copy size={12} /> Скопировать
                  </button>
                  <button onClick={() => sendToTelegram(d.invite_token!, d.description, d.amount)}
                    className="flex-1 py-2 rounded-xl bg-primary/10 text-primary text-[11px] font-semibold flex items-center justify-center gap-1">
                    <Send size={12} /> В Telegram
                  </button>
                </div>
                <button onClick={() => revokeInvite(d.id)}
                  className="w-full py-1.5 rounded-xl bg-secondary text-muted-foreground text-[10px] flex items-center justify-center gap-1">
                  <Ban size={10} /> Отозвать ссылку
                </button>
              </div>
            )}

            {/* Creditor: confirm/reject */}
            {isCreditor && d.status === "pending_confirmation" && (
              <div className="flex gap-1.5 pt-1">
                <button onClick={() => confirmPayment(d.id)}
                  className="flex-1 py-2 rounded-xl bg-income/15 text-income text-[11px] font-semibold flex items-center justify-center gap-1">
                  <CheckCircle2 size={12} /> Подтвердить
                </button>
                <button onClick={() => rejectPayment(d.id)}
                  className="flex-1 py-2 rounded-xl bg-expense/15 text-expense text-[11px] font-semibold flex items-center justify-center gap-1">
                  <XCircle size={12} /> Отклонить
                </button>
              </div>
            )}

            {isCreditor && (
              <button onClick={() => deleteDebt(d.id)}
                className="text-[10px] text-muted-foreground hover:text-expense flex items-center gap-1 mt-1">
                <Trash2 size={10} /> Удалить
              </button>
            )}
          </motion.div>
        );
      })}

      {archived.length > 0 && (
        <>
          <button
            onClick={() => setShowArchive(!showArchive)}
            className="w-full card-glass p-2.5 flex items-center justify-between text-xs font-semibold text-muted-foreground"
          >
            <span className="flex items-center gap-2">
              <Archive size={14} /> Архив ({archived.length})
            </span>
            <span>{showArchive ? "▲" : "▼"}</span>
          </button>
          <AnimatePresence>
            {showArchive && archived.map((d) => (
              <motion.div
                key={d.id}
                initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
                className="card-glass p-3 border border-border opacity-70"
              >
                <div className="flex justify-between items-start">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">{d.description}</p>
                    <p className="text-[10px] text-muted-foreground">
                      {d.status === "completed" ? "Закрыт" : "Отозван"}
                      {d.closed_at && ` · ${new Date(d.closed_at).toLocaleDateString("ru-RU")}`}
                    </p>
                  </div>
                  <p className="text-sm font-bold text-foreground">{d.amount.toLocaleString("ru-RU")} ₽</p>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </>
      )}
      </motion.div>
      )}
      </AnimatePresence>

      {/* Partial payment modal */}
      <AnimatePresence>
        {partialPayDebt && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4"
            onClick={() => !partialSaving && setPartialPayDebt(null)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="card-glass w-full max-w-md p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-base font-bold text-foreground">Частичная выплата</p>
                  <p className="text-[11px] text-muted-foreground truncate">{partialPayDebt.description}</p>
                </div>
                <button onClick={() => !partialSaving && setPartialPayDebt(null)} className="text-muted-foreground">
                  <X size={18} />
                </button>
              </div>
              <div className="bg-secondary/50 rounded-xl p-2.5 text-[11px] space-y-0.5">
                <div className="flex justify-between"><span className="text-muted-foreground">Всего долг:</span><span className="font-semibold">{Number(partialPayDebt.amount).toLocaleString("ru-RU")} ₽</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Уже выплачено:</span><span className="font-semibold text-income">{Number(partialPayDebt.paid_amount || 0).toLocaleString("ru-RU")} ₽</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Осталось:</span><span className="font-semibold text-expense">{Math.max(0, Number(partialPayDebt.amount) - Number(partialPayDebt.paid_amount || 0)).toLocaleString("ru-RU")} ₽</span></div>
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground mb-1 block">Сумма выплаты ₽</label>
                <input
                  type="number" autoFocus value={partialAmount} onChange={(e) => setPartialAmount(e.target.value)} placeholder="0"
                  className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-[10px] text-muted-foreground mb-1 block">Комментарий (необязательно)</label>
                <textarea
                  value={partialComment} onChange={(e) => setPartialComment(e.target.value)} placeholder="Например: перевёл на карту"
                  maxLength={200} rows={2}
                  className="w-full bg-secondary text-foreground text-sm rounded-xl px-3 py-2.5 outline-none focus:ring-1 focus:ring-primary resize-none"
                />
              </div>
              <button
                onClick={submitPartialPay} disabled={partialSaving}
                className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <Send size={14} /> {partialSaving ? "Отправка..." : "Отправить на подтверждение"}
              </button>
              <p className="text-[10px] text-muted-foreground text-center">Кредитор получит уведомление в Telegram и подтвердит получение</p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>

  );
};

export default SharedDebts;
