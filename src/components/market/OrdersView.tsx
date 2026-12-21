import { useEffect, useRef, useState } from "react";
import { ImagePlus, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { ORDER_STATUSES, buyerCanCancel, canReview, formatPrice, marketError, orderStatusLabel, orderStep } from "@/lib/market/catalog";
import type { Order } from "@/lib/market/types";
import { useInvalidateMarket, useMarketNav, useOrders } from "./api";
import { MarketPhoto, uploadMarketPhoto } from "./photos";
import { Stars, ViewShell } from "./shared";

function ReviewForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const nav = useMarketNav();
  const [rating, setRating] = useState(5);
  const [quality, setQuality] = useState(5);
  const [service, setService] = useState(5);
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const add = async (files: FileList | null) => {
    for (const file of Array.from(files ?? []).slice(0, 5 - photos.length)) {
      if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { toast.error("Нужно изображение до 10 МБ"); continue; }
      try { const path = await uploadMarketPhoto(nav.userId, file); setPhotos((prev) => [...prev, path]); } catch { toast.error("Не удалось загрузить фото"); }
    }
    if (input.current) input.current.value = "";
  };
  const send = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("submit_review", { _order_id: order.id, _rating: rating, _quality: quality, _service: service, _body: body, _photos: photos });
    setBusy(false);
    if (error) { toast.error(marketError(error.message)); return; }
    toast.success("Спасибо! Отзыв опубликован");
    onDone();
  };
  return (
    <form className="space-y-3 rounded-2xl bg-secondary/50 p-3" onSubmit={(e) => { e.preventDefault(); send(); }} data-testid="review-form">
      {([["Общая оценка", rating, setRating], ["Качество товара", quality, setQuality], ["Обслуживание", service, setService]] as const).map(([label, value, set]) => <div key={label} className="flex items-center justify-between text-xs text-foreground"><span>{label}</span><Stars value={value} onChange={set} label={label} size={20} /></div>)}
      <textarea className="market-input min-h-20" maxLength={3000} placeholder="Расскажите о покупке" aria-label="Текст отзыва" value={body} onChange={(e) => setBody(e.target.value)} />
      <div className="flex gap-2">
        {photos.map((path) => <div key={path} className="relative h-14 w-14 overflow-hidden rounded-xl"><MarketPhoto path={path} alt="Фото к отзыву" className="h-full w-full" /><button type="button" aria-label="Удалить фото" className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-full bg-background/80" onClick={() => setPhotos((prev) => prev.filter((item) => item !== path))}><X size={11} /></button></div>)}
        {photos.length < 5 && <button type="button" onClick={() => input.current?.click()} aria-label="Прикрепить фото к отзыву" className="grid h-14 w-14 place-items-center rounded-xl border border-dashed border-border text-muted-foreground"><ImagePlus size={17} /></button>}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => add(e.target.files)} />
      </div>
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50">Опубликовать отзыв</button>
    </form>
  );
}

/** The buyer's order history with live status. */
export default function OrdersView() {
  const nav = useMarketNav();
  const orders = useOrders({ buyerId: nav.userId });
  const invalidate = useInvalidateMarket();
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);

  useEffect(() => {
    const channel = supabase.channel("market_orders_buyer_" + nav.userId)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `buyer_id=eq.${nav.userId}` }, () => invalidate("orders"))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nav.userId]);

  const cancel = async () => {
    if (!cancelId) return;
    const { error } = await supabase.rpc("update_order_status", { _order_id: cancelId, _status: "cancelled" });
    setCancelId(null);
    if (error) toast.error(marketError(error.message)); else toast.success("Заказ отменён");
    invalidate("orders");
  };

  return (
    <ViewShell title="Мои заказы" onBack={nav.pop} testId="orders-view">
      <div className="space-y-3 px-4 pt-2">
        {orders.isLoading && <p className="py-10 text-center text-sm text-muted-foreground">Загрузка…</p>}
        {!orders.isLoading && (orders.data ?? []).length === 0 && <p className="py-14 text-center text-sm text-muted-foreground" data-testid="orders-empty">Заказов пока нет</p>}
        {(orders.data ?? []).map((order) => {
          const step = orderStep(order.status);
          return (
            <article key={order.id} className="space-y-3 rounded-3xl border border-border bg-card p-3" data-testid="order-card" data-status={order.status}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0"><p className="text-sm font-bold text-foreground">Заказ №{order.number}</p><button type="button" className="truncate text-xs text-primary" onClick={() => nav.push({ name: "shop", id: order.shop_id })}>{order.shops?.name ?? "Магазин"}</button><p className="text-[11px] text-muted-foreground">{new Date(order.created_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p></div>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${order.status === "cancelled" ? "bg-expense/15 text-expense" : order.status === "completed" ? "bg-income/15 text-income" : "bg-primary/15 text-primary"}`} data-testid="order-status">{orderStatusLabel(order.status)}</span>
              </div>
              {step >= 0 && <div className="flex gap-1" role="progressbar" aria-label="Ход заказа" aria-valuemin={0} aria-valuemax={5} aria-valuenow={step} aria-valuetext={orderStatusLabel(order.status)}>{ORDER_STATUSES.slice(0, 6).map((status, index) => <span key={status.id} title={status.label} className={`h-1.5 flex-1 rounded-full ${index <= step ? "bg-primary" : "bg-secondary"}`} />)}</div>}
              <ul className="space-y-1.5">{(order.order_items ?? []).map((item) => <li key={item.id} className="flex items-center gap-2 text-xs"><MarketPhoto path={item.photo} alt={item.title} className="h-9 w-9 shrink-0 rounded-lg" /><span className="min-w-0 flex-1 truncate text-foreground">{item.title}{[item.size, item.color].filter(Boolean).length ? ` · ${[item.size, item.color].filter(Boolean).join(", ")}` : ""}</span><span className="shrink-0 text-muted-foreground">{item.quantity} × {formatPrice(item.price)}</span></li>)}</ul>
              {order.comment && <p className="rounded-xl bg-secondary/50 px-3 py-2 text-xs text-muted-foreground">{order.comment}</p>}
              <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">{order.payment_received ? (order.refunded ? "Оплата возвращается продавцом" : "Продавец подтвердил оплату") : "Оплата согласуется с продавцом"}</span><span className="text-lg font-extrabold text-foreground">{formatPrice(order.total)}</span></div>
              <div className="flex gap-2">
                {order.conversation_id && <button type="button" onClick={() => nav.openConversation(order.conversation_id!)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-secondary py-2.5 text-xs font-semibold text-foreground"><MessageCircle size={14} /> Чат с продавцом</button>}
                {buyerCanCancel(order.status) && <button type="button" onClick={() => setCancelId(order.id)} className="flex-1 rounded-xl bg-expense/10 py-2.5 text-xs font-semibold text-expense">Отменить заказ</button>}
                {canReview(order) && reviewing !== order.id && <button type="button" onClick={() => setReviewing(order.id)} className="flex-1 rounded-xl bg-primary py-2.5 text-xs font-semibold text-primary-foreground">Оставить отзыв</button>}
              </div>
              {order.status === "completed" && !canReview(order) && <p className="text-[11px] text-muted-foreground">Вы оставили отзыв на этот заказ.</p>}
              {reviewing === order.id && <ReviewForm order={order} onDone={() => { setReviewing(null); invalidate(); }} />}
            </article>
          );
        })}
      </div>
      <AlertDialog open={!!cancelId} onOpenChange={(open) => { if (!open) setCancelId(null); }}>
        <AlertDialogContent className="max-w-xs rounded-3xl">
          <AlertDialogHeader><AlertDialogTitle>Отменить заказ?</AlertDialogTitle><AlertDialogDescription>Продавец увидит отмену, товары вернутся в наличие.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Не отменять</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={cancel}>Отменить заказ</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ViewShell>
  );
}
