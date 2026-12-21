import { useState } from "react";
import { Megaphone, MessageCircle, Palette, Share2, ShoppingBag, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useCart, useFavorites, useListingsBy, useMarketNav, useShop } from "./api";
import { ShopStorefront } from "./ShopStorefront";
import { Reviews } from "./Reviews";
import { ReportButton, ViewShell } from "./shared";

export default function ShopPage({ id }: { id: string }) {
  const nav = useMarketNav();
  const shop = useShop(id);
  const listings = useListingsBy("shop-public", "shop_id", id, true);
  const favorites = useFavorites();
  const cart = useCart();
  const [busy, setBusy] = useState(false);

  if (shop.isLoading) return <ViewShell title="Магазин" onBack={nav.pop}><div className="m-4 h-40 animate-pulse rounded-3xl bg-secondary" /></ViewShell>;
  if (!shop.data) return <ViewShell title="Магазин" onBack={nav.pop}><p className="p-8 text-center text-sm text-muted-foreground">Магазин недоступен</p></ViewShell>;
  const data = shop.data;
  const own = data.owner_id === nav.userId;
  const cartCount = (cart.data ?? []).filter((item) => item.listings?.shop_id === id).reduce((sum, item) => sum + item.quantity, 0);

  const write = async () => {
    if (busy) return;
    setBusy(true);
    const { data: conversation, error } = await supabase.rpc("create_direct_conversation", { _target_id: data.owner_id });
    setBusy(false);
    if (error || !conversation) { toast.error("Не удалось открыть чат: продавец ограничил личные сообщения"); return; }
    nav.openConversation(conversation as string);
  };
  const share = async () => {
    const url = `${window.location.origin}/?shop=${data.id}`;
    try { if (navigator.share) await navigator.share({ title: data.name, url }); else { await navigator.clipboard.writeText(url); toast.success("Ссылка на магазин скопирована"); } } catch { /* closed */ }
  };

  return (
    <ViewShell title={data.name} onBack={nav.pop} testId="shop-page" actions={
      <button type="button" aria-label="Корзина" onClick={() => nav.push({ name: "cart" })} className="relative grid h-10 w-10 place-items-center rounded-full bg-secondary/60"><ShoppingBag size={18} />{cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">{cartCount}</span>}</button>
    }>
      {data.is_blocked && <p className="m-4 rounded-xl bg-expense/10 p-3 text-xs text-expense">Магазин заблокирован модератором и не виден покупателям.</p>}
      <ShopStorefront shop={data} listings={listings.data ?? []} favorites={favorites.ids} onFavorite={favorites.toggle} onOpenListing={(listingId) => nav.push({ name: "listing", id: listingId })}
        actions={<>
          {own ? <>
            <button type="button" className="shop-btn" onClick={() => nav.push({ name: "business" })}><SlidersHorizontal size={15} /> Кабинет</button>
            <button type="button" className="shop-btn-ghost" onClick={() => nav.push({ name: "designer" })}><Palette size={15} /> Оформление</button>
          </> : <button type="button" className="shop-btn" onClick={write} disabled={busy}><MessageCircle size={15} /> Написать</button>}
          {data.community_id && <button type="button" className="shop-btn-ghost" onClick={() => nav.openCommunity(data.community_id!)}><Megaphone size={15} /> Сообщество</button>}
          <button type="button" className="shop-btn-ghost" onClick={share} aria-label="Поделиться магазином"><Share2 size={15} /></button>
        </>}
        footer={<section className="space-y-3 pt-2">
          <h3 className="text-sm font-bold">Отзывы покупателей</h3>
          <Reviews shopId={id} tone="shop" />
          {!own && <ReportButton target={{ shop_id: id }} label="Пожаловаться на магазин" className="shop-muted inline-flex items-center gap-1.5 text-xs" />}
        </section>} />
    </ViewShell>
  );
}
