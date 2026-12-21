import { useRef, useState } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { effectivePrice, formatPrice, groupCart, marketError } from "@/lib/market/catalog";
import type { CartItem } from "@/lib/market/types";
import { useCart, useInvalidateMarket, useMarketNav } from "./api";
import { MarketPhoto } from "./photos";
import { ViewShell } from "./shared";

export default function CartView() {
  const nav = useMarketNav();
  const cart = useCart();
  const invalidate = useInvalidateMarket();
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  // One request id per shop: a repeated tap or a retry after a network error returns the same order.
  const requestIds = useRef<Record<string, string>>({});
  const groups = groupCart(cart.data ?? []);

  const change = async (item: CartItem, quantity: number) => {
    const { error } = quantity < 1 ? await supabase.from("cart_items").delete().eq("id", item.id) : await supabase.from("cart_items").update({ quantity: Math.min(99, quantity) }).eq("id", item.id);
    if (error) toast.error(marketError(error.message));
    invalidate("cart");
  };

  const checkout = async (shopId: string) => {
    if (busy) return;
    setBusy(shopId);
    requestIds.current[shopId] ??= crypto.randomUUID();
    const { error } = await supabase.rpc("place_order", { _shop_id: shopId, _comment: comments[shopId] ?? "", _client_id: requestIds.current[shopId] });
    setBusy(null);
    if (error) { toast.error(marketError(error.message)); invalidate("cart"); return; }
    delete requestIds.current[shopId];
    await invalidate();
    toast.success("Заказ отправлен продавцу в чат. Способ оплаты согласуйте с продавцом.");
    nav.pop(); nav.push({ name: "orders" });
  };

  return (
    <ViewShell title="Корзина" onBack={nav.pop} testId="cart-view">
      <div className="space-y-4 px-4 pt-2">
        {cart.isLoading && <p className="py-10 text-center text-sm text-muted-foreground">Загрузка…</p>}
        {!cart.isLoading && groups.length === 0 && <p className="py-14 text-center text-sm text-muted-foreground" data-testid="cart-empty">Корзина пуста. Товары магазинов можно добавить со страницы товара.</p>}
        {groups.map((group) => (
          <section key={group.shopId} className="space-y-3 rounded-3xl border border-border bg-card p-3" data-testid="cart-group" data-shop={group.shopName}>
            <button type="button" onClick={() => nav.push({ name: "shop", id: group.shopId })} className="text-sm font-bold text-foreground">{group.shopName}</button>
            {group.items.map((item) => item.listings && (
              <div key={item.id} className="flex gap-3" data-testid="cart-item">
                <MarketPhoto path={item.listings.photos[0]} alt={item.listings.title} className="h-16 w-16 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-foreground">{item.listings.title}</p>
                  <p className="text-[11px] text-muted-foreground">{[item.size, item.color].filter(Boolean).join(" · ") || "Без вариантов"}</p>
                  <div className="mt-1 flex items-center justify-between">
                    <div className="flex items-center rounded-lg border border-border">
                      <button type="button" aria-label={`Меньше: ${item.listings.title}`} className="grid h-8 w-8 place-items-center" onClick={() => change(item, item.quantity - 1)}><Minus size={13} /></button>
                      <span className="w-6 text-center text-xs font-semibold" data-testid="cart-quantity">{item.quantity}</span>
                      <button type="button" aria-label={`Больше: ${item.listings.title}`} className="grid h-8 w-8 place-items-center" onClick={() => change(item, item.quantity + 1)}><Plus size={13} /></button>
                    </div>
                    <span className="text-sm font-bold text-foreground">{formatPrice(effectivePrice(item.listings) * item.quantity)}</span>
                  </div>
                </div>
                <button type="button" aria-label={`Удалить из корзины: ${item.listings.title}`} className="self-start text-muted-foreground hover:text-expense" onClick={() => change(item, 0)}><Trash2 size={15} /></button>
              </div>
            ))}
            {group.problems.map((problem) => <p key={problem} className="rounded-xl bg-warning/10 px-3 py-2 text-xs text-warning">{problem}</p>)}
            <textarea className="market-input min-h-16" maxLength={1000} placeholder="Комментарий к заказу: адрес, удобное время, пожелания" aria-label={`Комментарий к заказу: ${group.shopName}`} value={comments[group.shopId] ?? ""} onChange={(e) => setComments((prev) => ({ ...prev, [group.shopId]: e.target.value }))} />
            <div className="flex items-center justify-between"><span className="text-sm text-muted-foreground">Итого</span><span className="text-xl font-extrabold text-foreground" data-testid="cart-total">{formatPrice(group.total)}</span></div>
            <button type="button" disabled={busy === group.shopId || group.problems.length > 0} onClick={() => checkout(group.shopId)} className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">Оформить заказ</button>
            <p className="text-center text-[11px] text-muted-foreground">Онлайн-оплаты нет: заказ уйдёт продавцу в чат, способ оплаты вы согласуете с ним напрямую.</p>
          </section>
        ))}
      </div>
    </ViewShell>
  );
}
