import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Ban, CalendarDays, Check, CheckCircle2, Clock, Copy, History, Link as LinkIcon, Pencil, Plus, Send, Trash2, UserRound, Wallet, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useFinance } from "@/contexts/FinanceContext";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { daysLeft, progressPercent, recommendedDaily, remainingAmount, socialDebtState } from "@/lib/finance/plan";
import { AnimatedNumber, ConfirmDialog, EmptyNote, ProgressBar } from "./parts";
import { UserPicker } from "./UserPicker";
import { personName, type DebtPayment, type DebtPerson, type SharedDebt, type SharedDebtsData } from "./useSharedDebts";

const APP_URL = "https://cubetracer.com";
const money = (value: number) => `${Math.round(Number(value || 0)).toLocaleString("ru-RU")} ₽`;
const inviteUrl = (token: string) => `${APP_URL}/debt-invite/${token}`;
type Mode = "user" | "link" | "private";
type Draft = { description: string; amount: string; deadline: string };
const EMPTY: Draft = { description: "", amount: "", deadline: "" };

const notify = (body: Record<string, unknown>) => { supabase.functions.invoke("shared-debt-notify", { body }).catch(() => undefined); };

export default function SocialDebts({ data, debts }: { data: SharedDebtsData; debts: SharedDebt[] }) {
  const { t, language } = useFinance();
  const { uid, payments, people, reload } = data;
  const [adding, setAdding] = useState(false);
  const [mode, setMode] = useState<Mode>("user");
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [target, setTarget] = useState<DebtPerson | null>(null);
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [payId, setPayId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payComment, setPayComment] = useState("");
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ title: string; description?: string; label: string; run: () => void } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const date = (iso: string) => new Date(iso).toLocaleDateString(language === "ru" ? "ru-RU" : "en-US", { day: "numeric", month: "short", year: "numeric" });
  const fail = (error: { message: string } | null) => { if (error) { toast.error(t("Не удалось выполнить действие", "The action failed")); console.error(error.message); } return !!error; };

  /** Runs one server action at a time per record, so a double tap cannot repeat it. */
  const act = async (key: string, run: () => PromiseLike<{ error: { message: string } | null }>, done?: string) => {
    if (busy) return false;
    setBusy(key);
    const { error } = await run();
    setBusy(null);
    if (fail(error)) return false;
    if (done) toast.success(done);
    reload();
    return true;
  };

  const create = async () => {
    const amount = Math.round(Number(draft.amount));
    if (!draft.description.trim() || !(amount > 0) || !uid) { toast.error(t("Укажите описание и сумму", "Fill in the description and amount")); return; }
    if (mode === "user" && !target) { toast.error(t("Выберите пользователя CUBE", "Choose a CUBE user")); return; }
    if (saving) return;
    setSaving(true);
    const { error } = mode === "user"
      ? await supabase.rpc("create_shared_debt_for_user", { _target_id: target!.id, _amount: amount, _description: draft.description.trim(), _deadline: draft.deadline || null })
      : await supabase.from("shared_debts").insert({ creditor_user_id: uid, amount, description: draft.description.trim(), deadline: draft.deadline || null, status: "active", ...(mode === "private" ? { invite_token: null } : {}) } as never);
    setSaving(false);
    if (fail(error)) return;
    toast.success(mode === "user" ? t("Предложение отправлено. Долг станет общим после согласия.", "Proposal sent. The debt becomes shared once accepted.") : mode === "link" ? t("Долг создан. Отправьте ссылку должнику.", "Debt created. Send the link to the debtor.") : t("Долг записан.", "Debt saved."));
    setDraft(EMPTY); setTarget(null); setAdding(false);
    reload();
  };

  const saveTerms = async (debt: SharedDebt) => {
    const amount = Math.round(Number(draft.amount));
    if (!draft.description.trim() || !(amount > 0)) { toast.error(t("Укажите описание и сумму", "Fill in the description and amount")); return; }
    if (amount < Number(debt.paid_amount || 0)) { toast.error(t("Сумма не может быть меньше уже возвращённой", "Amount cannot be below what is already repaid")); return; }
    if (busy) return;
    setBusy(debt.id);
    const { data: result, error } = await supabase.rpc("propose_shared_debt_terms", { _debt_id: debt.id, _amount: amount, _description: draft.description.trim(), _deadline: draft.deadline || null });
    setBusy(null);
    if (fail(error)) return;
    toast.success(result === "proposed" ? t("Новые условия отправлены на подтверждение второй стороне", "New terms were sent to the other side for confirmation") : t("Условия обновлены", "Terms updated"));
    setEditId(null); setDraft(EMPTY);
    reload();
  };

  const submitPayment = async (debt: SharedDebt) => {
    const value = Math.round(Number(payAmount));
    const left = remainingAmount(debt.amount, debt.paid_amount);
    if (!(value > 0)) { toast.error(t("Введите сумму больше 0", "Enter an amount above 0")); return; }
    if (value > left) { toast.error(`${t("Максимум", "Maximum")} ${money(left)}`); return; }
    if (busy) return;
    setBusy(debt.id);
    const { data: inserted, error } = await supabase.from("debt_payments").insert({ debt_id: debt.id, amount: value, comment: payComment.trim() || null, status: "pending" }).select().single();
    setBusy(null);
    if (fail(error) || !inserted) return;
    notify({ debtId: debt.id, event: "partial_payment_requested", paymentId: inserted.id });
    setPayId(null); setPayAmount(""); setPayComment("");
    toast.success(t("Выплата отправлена кредитору на подтверждение", "Payment sent to the creditor for confirmation"));
    reload();
  };

  const resolvePayment = async (payment: DebtPayment, debt: SharedDebt, accept: boolean) => {
    if (busy) return;
    setBusy(payment.id);
    const { data: closed, error } = await supabase.rpc("resolve_shared_debt_payment", { _payment_id: payment.id, _accept: accept });
    setBusy(null);
    if (fail(error)) return;
    notify({ debtId: debt.id, event: accept ? "partial_payment_confirmed" : "partial_payment_rejected", paymentId: payment.id });
    toast.success(!accept ? t("Выплата отклонена", "Payment rejected") : closed ? t("Долг полностью возвращён и закрыт", "The debt is fully repaid and closed") : t("Выплата подтверждена", "Payment confirmed"));
    reload();
  };

  const startEdit = (debt: SharedDebt) => { setAdding(false); setEditId(debt.id); setDraft({ description: debt.description, amount: String(Math.round(Number(debt.amount))), deadline: debt.deadline || "" }); };

  const fields = (
    <>
      <input className="fin-input" aria-label={t("Описание долга", "Debt description")} placeholder={t("Описание (за что долг)", "Description")} maxLength={300} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
      <input className="fin-input" aria-label={t("Сумма долга", "Debt amount")} placeholder={t("Сумма ₽", "Amount ₽")} type="number" inputMode="numeric" min="1" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} />
      <label className="block text-[11px] text-muted-foreground">{t("Срок возврата (необязательно)", "Return date (optional)")}
        <input className="fin-input mt-1" type="date" value={draft.deadline} onChange={(e) => setDraft({ ...draft, deadline: e.target.value })} />
      </label>
    </>
  );

  const modes: { id: Mode; label: string; icon: typeof UserRound }[] = [
    { id: "user", label: t("Пользователь CUBE", "CUBE user"), icon: UserRound },
    { id: "link", label: t("По ссылке", "By link"), icon: LinkIcon },
    { id: "private", label: t("Без приглашения", "No invite"), icon: Wallet },
  ];

  return (
    <>
      {debts.length === 0 && !adding && <EmptyNote>{t("Зафиксируйте взаимный долг — он станет общим после согласия второй стороны", "Record a mutual debt — it becomes shared once the other side agrees")}</EmptyNote>}

      {debts.map((debt) => {
        const isCreditor = debt.creditor_user_id === uid;
        const isInvited = debt.pending_debtor_id === uid && !debt.debtor_user_id;
        const state = socialDebtState(debt);
        const otherId = isCreditor ? (debt.debtor_user_id || debt.pending_debtor_id) : debt.creditor_user_id;
        const other = otherId ? people[otherId] : undefined;
        const otherName = otherId ? personName(other, t("Пользователь CUBE", "CUBE user")) : t("Участник не выбран", "No participant yet");
        const left = remainingAmount(debt.amount, debt.paid_amount);
        const percent = progressPercent(debt.amount, debt.paid_amount);
        const daily = recommendedDaily(debt.amount, debt.paid_amount, debt.deadline);
        const debtPayments = payments.filter((payment) => payment.debt_id === debt.id);
        const pending = debtPayments.filter((payment) => payment.status === "pending");
        const stateLabel: Record<string, { text: string; tone: string; icon: typeof Clock }> = {
          invited: { text: isCreditor ? t("Ждёт согласия", "Awaiting consent") : t("Ждёт вашего согласия", "Awaiting your consent"), tone: "text-warning", icon: Clock },
          link: { text: t("Ждёт принятия по ссылке", "Awaiting acceptance by link"), tone: "text-warning", icon: Clock },
          private: { text: t("Не подтверждён второй стороной", "Not confirmed by the other side"), tone: "text-muted-foreground", icon: Clock },
          confirmed: { text: t("Подтверждён обеими сторонами", "Confirmed by both sides"), tone: "fin-text", icon: CheckCircle2 },
          awaiting_close: { text: t("Ждёт подтверждения погашения", "Awaiting repayment confirmation"), tone: "text-warning", icon: Clock },
        };
        const label = stateLabel[state];

        if (editId === debt.id) {
          return (
            <motion.form key={debt.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} onSubmit={(e) => { e.preventDefault(); saveTerms(debt); }} className="fin-item space-y-2.5 p-3.5" data-testid="social-edit-form">
              <div className="flex items-center justify-between"><p className="text-sm font-semibold text-foreground">{t("Изменить условия", "Change terms")}</p><button type="button" aria-label={t("Закрыть", "Close")} onClick={() => { setEditId(null); setDraft(EMPTY); }} className="text-muted-foreground"><X size={16} /></button></div>
              {fields}
              {debt.debtor_user_id && <p className="text-[11px] text-muted-foreground">{t("Изменения вступят в силу только после подтверждения второй стороной.", "Changes take effect only after the other side confirms.")}</p>}
              <button type="submit" disabled={busy === debt.id} className="fin-solid w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50">{debt.debtor_user_id ? t("Отправить на подтверждение", "Send for confirmation") : t("Сохранить", "Save")}</button>
            </motion.form>
          );
        }

        return (
          <motion.article key={debt.id} layout className="fin-item space-y-3 p-3.5" data-testid="social-card" data-debt={debt.description} data-state={state}>
            <div className="flex items-center gap-2">
              <div className="flex items-center">
                <ChatAvatar path={isCreditor ? other?.avatar_url : undefined} name={isCreditor ? otherName : t("Я", "Me")} className="h-9 w-9 border-2 border-card" fallbackClassName="fin-soft text-xs font-bold" />
                <ArrowRight size={14} className="fin-text mx-1" />
                <ChatAvatar path={isCreditor ? undefined : other?.avatar_url} name={isCreditor ? t("Я", "Me") : otherName} className="h-9 w-9 border-2 border-card" fallbackClassName="fin-soft text-xs font-bold" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-foreground" data-testid="social-direction">{isCreditor ? `${otherName} → ${t("мне", "me")}` : `${t("Я", "I")} → ${otherName}`}</p>
                <p className={`flex items-center gap-1 truncate text-[11px] font-medium ${label.tone}`} data-testid="social-status"><label.icon size={11} /> {label.text}</p>
              </div>
              {isCreditor && state !== "awaiting_close" && (
                <div className="flex shrink-0">
                  <button type="button" aria-label={`${t("Изменить условия", "Change terms")}: ${debt.description}`} onClick={() => startEdit(debt)} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-secondary hover:text-foreground"><Pencil size={14} /></button>
                  <button type="button" aria-label={`${t("Удалить", "Delete")}: ${debt.description}`} onClick={() => setConfirm({ title: t("Удалить социальный долг?", "Delete this social debt?"), description: t("Запись исчезнет у обеих сторон вместе с историей выплат.", "The record disappears for both sides together with its payments."), label: t("Удалить", "Delete"), run: () => act(debt.id, () => supabase.from("shared_debts").delete().eq("id", debt.id)) })} className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground hover:bg-expense/10 hover:text-expense"><Trash2 size={14} /></button>
                </div>
              )}
            </div>

            <p className="text-sm text-foreground">{debt.description}</p>

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{t("Осталось вернуть", "Left to repay")}</p>
                <p className="fin-text text-2xl font-extrabold leading-none" data-testid="social-remaining"><AnimatedNumber value={left} format={money} /></p>
              </div>
              <p className="text-right text-[11px] text-muted-foreground">
                {t("возвращено", "repaid")} {money(debt.paid_amount)} {t("из", "of")} {money(debt.amount)}
                {debt.deadline && <><br /><span className="inline-flex items-center gap-1"><CalendarDays size={10} /> {t("до", "by")} {date(debt.deadline)}</span></>}
              </p>
            </div>
            <ProgressBar percent={percent} label={`${t("Возвращено", "Repaid")}: ${debt.description}`} />
            {state === "confirmed" && daily > 0 && debt.deadline && <p className="text-[11px] text-muted-foreground">{t("Рекомендуется в день", "Recommended per day")}: <span className="font-semibold text-foreground">{money(daily)}</span> · {daysLeft(debt.deadline)} {t("дн.", "d")}</p>}

            {/* Consent of the invited user */}
            {isInvited && (
              <div className="fin-soft space-y-2 rounded-xl p-3" data-testid="social-invite">
                <p className="text-xs font-semibold">{otherName} {t("предлагает зафиксировать этот долг. Он станет вашим обязательством только после согласия.", "proposes to record this debt. It becomes your obligation only after you agree.")}</p>
                <div className="flex gap-2">
                  <button type="button" disabled={!!busy} onClick={() => act(debt.id, () => supabase.rpc("respond_shared_debt_invite", { _debt_id: debt.id, _accept: true }), t("Долг подтверждён", "Debt confirmed"))} className="fin-solid flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold disabled:opacity-50"><Check size={13} /> {t("Подтвердить долг", "Confirm debt")}</button>
                  <button type="button" disabled={!!busy} onClick={() => act(debt.id, () => supabase.rpc("respond_shared_debt_invite", { _debt_id: debt.id, _accept: false }), t("Предложение отклонено", "Proposal declined"))} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-secondary py-2 text-xs font-semibold text-foreground disabled:opacity-50"><XCircle size={13} /> {t("Отклонить", "Decline")}</button>
                </div>
              </div>
            )}

            {/* Changed terms wait for the other side */}
            {debt.pending_terms && (
              <div className="space-y-2 rounded-xl bg-warning/10 p-3" data-testid="social-terms">
                <p className="text-xs font-semibold text-foreground">{isCreditor ? t("Новые условия ждут подтверждения второй стороны", "New terms await the other side") : t("Кредитор предлагает новые условия", "The creditor proposes new terms")}</p>
                <p className="text-[11px] text-muted-foreground">{money(debt.pending_terms.amount)} · {debt.pending_terms.description}{debt.pending_terms.deadline ? ` · ${t("до", "by")} ${date(debt.pending_terms.deadline)}` : ` · ${t("без срока", "no date")}`}</p>
                <div className="flex gap-2">
                  {!isCreditor && <button type="button" disabled={!!busy} onClick={() => act(debt.id, () => supabase.rpc("respond_shared_debt_terms", { _debt_id: debt.id, _accept: true }), t("Новые условия приняты", "New terms accepted"))} className="fin-solid flex-1 rounded-xl py-2 text-xs font-semibold disabled:opacity-50">{t("Принять условия", "Accept terms")}</button>}
                  <button type="button" disabled={!!busy} onClick={() => act(debt.id, () => supabase.rpc("respond_shared_debt_terms", { _debt_id: debt.id, _accept: false }), isCreditor ? t("Предложение отозвано", "Proposal withdrawn") : t("Условия остались прежними", "Terms stay as they were"))} className="flex-1 rounded-xl bg-secondary py-2 text-xs font-semibold text-foreground disabled:opacity-50">{isCreditor ? t("Отозвать предложение", "Withdraw proposal") : t("Отклонить", "Decline")}</button>
                </div>
              </div>
            )}

            {/* Creditor confirms each reported payment once */}
            {isCreditor && pending.map((payment) => (
              <div key={payment.id} className="space-y-2 rounded-xl bg-warning/10 p-3" data-testid="social-pending-payment">
                <p className="text-xs font-semibold text-foreground">{otherName} {t("сообщает о возврате", "reports a repayment of")} <span className="fin-text">{money(payment.amount)}</span></p>
                {payment.comment && <p className="text-[11px] italic text-muted-foreground">«{payment.comment}»</p>}
                <div className="flex gap-2">
                  <button type="button" disabled={!!busy} onClick={() => resolvePayment(payment, debt, true)} className="fin-solid flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold disabled:opacity-50"><CheckCircle2 size={13} /> {t("Подтвердить", "Confirm")}</button>
                  <button type="button" disabled={!!busy} onClick={() => resolvePayment(payment, debt, false)} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-secondary py-2 text-xs font-semibold text-foreground disabled:opacity-50"><XCircle size={13} /> {t("Отклонить", "Reject")}</button>
                </div>
              </div>
            ))}

            {/* Debtor: partial or full repayment */}
            {!isCreditor && state === "confirmed" && left > 0 && (
              <>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setPayId(payId === debt.id ? null : debt.id); setPayAmount(""); setPayComment(""); }} className="fin-soft flex flex-1 items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-semibold"><Wallet size={13} /> {t("Вернул часть", "Repaid a part")}</button>
                  <button type="button" onClick={() => setConfirm({ title: t("Сообщить о полном погашении?", "Report full repayment?"), description: t("Кредитор должен будет подтвердить возврат.", "The creditor will have to confirm it."), label: t("Сообщить", "Report"), run: async () => { if (await act(debt.id, () => supabase.from("shared_debts").update({ status: "pending_confirmation" }).eq("id", debt.id), t("Отправлено кредитору на подтверждение", "Sent to the creditor for confirmation"))) notify({ debtId: debt.id, event: "marked_paid" }); } })} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-secondary py-2.5 text-xs font-semibold text-foreground"><CheckCircle2 size={13} /> {t("Погасил долг", "Repaid in full")}</button>
                </div>
                <AnimatePresence initial={false}>
                  {payId === debt.id && (
                    <motion.form initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} onSubmit={(e) => { e.preventDefault(); submitPayment(debt); }} className="space-y-2 overflow-hidden">
                      <input className="fin-input" type="number" inputMode="numeric" min="1" autoFocus aria-label={t("Сумма возврата", "Repayment amount")} placeholder={`${t("Сумма, до", "Amount, up to")} ${money(left)}`} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
                      <input className="fin-input" maxLength={200} aria-label={t("Комментарий", "Comment")} placeholder={t("Комментарий (необязательно)", "Comment (optional)")} value={payComment} onChange={(e) => setPayComment(e.target.value)} />
                      <button type="submit" disabled={busy === debt.id} className="fin-solid flex w-full items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-50"><Send size={13} /> {t("Отправить кредитору", "Send to creditor")}</button>
                    </motion.form>
                  )}
                </AnimatePresence>
                {pending.length > 0 && <p className="flex items-center justify-center gap-1 rounded-xl bg-warning/10 py-2 text-[11px] text-warning"><Clock size={12} /> {t("Выплата ждёт подтверждения кредитора", "A payment awaits the creditor")}</p>}
              </>
            )}

            {/* Creditor closes or returns a debt reported as repaid */}
            {isCreditor && state === "awaiting_close" && (
              <div className="flex gap-2">
                <button type="button" disabled={!!busy} onClick={async () => { if (await act(debt.id, () => supabase.from("shared_debts").update({ status: "completed", closed_at: new Date().toISOString(), paid_amount: debt.amount }).eq("id", debt.id), t("Долг закрыт и перенесён в архив", "Debt closed and archived"))) notify({ debtId: debt.id, event: "confirmed" }); }} className="fin-solid flex flex-1 items-center justify-center gap-1 rounded-xl py-2.5 text-xs font-semibold disabled:opacity-50"><CheckCircle2 size={13} /> {t("Подтвердить погашение", "Confirm repayment")}</button>
                <button type="button" disabled={!!busy} onClick={async () => { if (await act(debt.id, () => supabase.from("shared_debts").update({ status: "active" }).eq("id", debt.id), t("Долг возвращён в активные", "Debt returned to active"))) notify({ debtId: debt.id, event: "rejected" }); }} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-secondary py-2.5 text-xs font-semibold text-foreground disabled:opacity-50"><XCircle size={13} /> {t("Не получил", "Not received")}</button>
              </div>
            )}

            {/* Creditor shares the invitation link */}
            {isCreditor && state === "link" && debt.invite_token && (
              <div className="flex gap-2">
                <button type="button" onClick={() => { navigator.clipboard.writeText(inviteUrl(debt.invite_token!)); toast.success(t("Ссылка скопирована", "Link copied")); }} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-secondary py-2 text-[11px] font-semibold text-foreground"><Copy size={12} /> {t("Скопировать ссылку", "Copy link")}</button>
                <button type="button" onClick={() => window.open(`https://t.me/share/url?url=${encodeURIComponent(inviteUrl(debt.invite_token!))}&text=${encodeURIComponent(`${debt.description} — ${money(debt.amount)}`)}`, "_blank", "noopener")} className="fin-soft flex flex-1 items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold"><Send size={12} /> Telegram</button>
                <button type="button" aria-label={t("Отозвать ссылку", "Revoke link")} onClick={() => setConfirm({ title: t("Отозвать ссылку?", "Revoke the link?"), description: t("Должник больше не сможет её открыть, запись уйдёт в архив.", "The debtor can no longer open it; the record moves to the archive."), label: t("Отозвать", "Revoke"), run: () => act(debt.id, () => supabase.from("shared_debts").update({ status: "revoked", invite_token: null }).eq("id", debt.id), t("Ссылка отозвана", "Link revoked")) })} className="grid w-9 place-items-center rounded-xl bg-secondary text-muted-foreground"><Ban size={13} /></button>
              </div>
            )}

            {debtPayments.length > 0 && (
              <div>
                <button type="button" onClick={() => setHistoryId(historyId === debt.id ? null : debt.id)} aria-expanded={historyId === debt.id} className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground hover:text-foreground"><History size={12} /> {t("История выплат", "Payment history")} ({debtPayments.length})</button>
                <AnimatePresence initial={false}>
                  {historyId === debt.id && (
                    <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-2 space-y-1 overflow-hidden" data-testid="social-history">
                      {debtPayments.map((payment) => (
                        <li key={payment.id} className="flex items-center justify-between gap-2 rounded-xl bg-background/50 px-3 py-1.5 text-[11px]">
                          <span className="min-w-0"><span className="font-semibold text-foreground">{money(payment.amount)}</span> <span className={payment.status === "confirmed" ? "fin-text" : payment.status === "rejected" ? "text-expense" : "text-warning"}>{payment.status === "confirmed" ? t("подтверждена", "confirmed") : payment.status === "rejected" ? t("отклонена", "rejected") : t("ожидает", "pending")}</span>{payment.comment && <span className="block truncate italic text-muted-foreground">«{payment.comment}»</span>}</span>
                          <span className="shrink-0 text-muted-foreground">{date(payment.created_at)}</span>
                        </li>
                      ))}
                    </motion.ul>
                  )}
                </AnimatePresence>
              </div>
            )}
          </motion.article>
        );
      })}

      <AnimatePresence initial={false}>
        {adding ? (
          <motion.form initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} onSubmit={(e) => { e.preventDefault(); create(); }} className="fin-item space-y-2.5 p-3.5" data-testid="social-form">
            <div className="flex items-center justify-between"><p className="text-sm font-semibold text-foreground">{t("Новый социальный долг", "New social debt")}</p><button type="button" aria-label={t("Закрыть", "Close")} onClick={() => { setAdding(false); setDraft(EMPTY); setTarget(null); }} className="text-muted-foreground"><X size={16} /></button></div>
            <p className="text-[11px] text-muted-foreground">{t("Вы — тот, кому должны. Кто должен вам?", "You are the one who is owed. Who owes you?")}</p>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label={t("Способ приглашения", "Invitation method")}>
              {modes.map((item) => (
                <button key={item.id} type="button" role="radio" aria-checked={mode === item.id} onClick={() => setMode(item.id)} className={`flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold ${mode === item.id ? "fin-soft" : "bg-secondary text-muted-foreground"}`}><item.icon size={14} />{item.label}</button>
              ))}
            </div>
            {mode === "user" && uid && <UserPicker uid={uid} selected={target} onSelect={setTarget} />}
            {mode === "link" && <p className="text-[11px] text-muted-foreground">{t("После создания появится ссылка-приглашение: должник откроет её и подтвердит долг.", "After creating you get an invitation link: the debtor opens it and confirms the debt.")}</p>}
            {mode === "private" && <p className="text-[11px] text-muted-foreground">{t("Запись увидите только вы; она не считается подтверждённым обязательством другого человека.", "Only you see this record; it is not a confirmed obligation of another person.")}</p>}
            {fields}
            <button type="submit" disabled={saving} className="fin-solid w-full rounded-xl py-2.5 text-sm font-semibold disabled:opacity-50">{mode === "user" ? t("Отправить на подтверждение", "Send for confirmation") : t("Создать долг", "Create debt")}</button>
          </motion.form>
        ) : (
          <button type="button" onClick={() => { setEditId(null); setDraft(EMPTY); setAdding(true); }} className="fin-soft flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-semibold"><Plus size={15} /> {t("Добавить социальный долг", "Add social debt")}</button>
        )}
      </AnimatePresence>

      <ConfirmDialog open={!!confirm} title={confirm?.title ?? ""} description={confirm?.description} confirmLabel={confirm?.label ?? ""} cancelLabel={t("Отмена", "Cancel")} onClose={() => setConfirm(null)} onConfirm={() => { confirm?.run(); setConfirm(null); }} />
    </>
  );
}
