import { useEffect, useState } from "react";
import { Eye, Heart, MapPin, MessageCircle, Minus, Pencil, Plus, Share2, ShoppingBag, Star, Store, Truck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { categoryLabel, discountPercent, effectivePrice, formatPrice, inStock, marketError, ratingText } from "@/lib/market/catalog";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { PhotoViewer } from "@/components/PhotoViewer";
import { personLabel, useFavorites, useInvalidateMarket, useListing, useListingsBy, useMarketNav, useMyShop, usePeople, writeToSeller } from "./api";
import { ListingCard } from "./ListingCard";
import { MarketPhoto, photoUrl } from "./photos";
import { Reviews } from "./Reviews";
import { ReportButton, ViewShell } from "./shared";

export default function ListingPage({ id }: { id: string }) {
  const nav = useMarketNav();
  const { data: listing, isLoading } = useListing(id);
  const favorites = useFavorites();
  const invalidate = useInvalidateMarket();
  const myShop = useMyShop(nav.userId);
  const people = usePeople(listing && !listing.shop_id ? [listing.seller_id] : []);
  const others = useListingsBy("others", listing?.shop_id ? "shop_id" : "seller_id", listing?.shop_id ?? listing?.seller_id, true);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [viewer, setViewer] = useState<string | null>(null);
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);

  useEffect(() => { supabase.rpc("record_listing_view", { _listing_id: id }).then(() => undefined); }, [id]);

  if (isLoading) return <ViewShell title="Объявление" onBack={nav.pop}><div className="m-4 aspect-square animate-pulse rounded-3xl bg-secondary" /></ViewShell>;
  if (!listing) return <ViewShell title="Объявление" onBack={nav.pop}><p className="p-8 text-center text-sm text-muted-foreground" data-testid="listing-missing">Объявление недоступно: оно снято с публикации или удалено.</p></ViewShell>;

  const shop = listing.shops;
  const own = listing.seller_id === nav.userId || (!!listing.shop_id && myShop.data?.shop.id === listing.shop_id && (!myShop.data.staff || myShop.data.staff.can_products));
  const off = discountPercent(listing);
  const available = inStock(listing);
  const seller = people.data?.[listing.seller_id];
  const favorite = favorites.ids.has(listing.id);
  const max = listing.stock ?? 99;

  const share = async () => {
    const url = `${window.location.origin}/?listing=${listing.id}`;
    try {
      if (navigator.share) await navigator.share({ title: listing.title, url });
      else { await navigator.clipboard.writeText(url); toast.success("Ссылка на объявление скопирована"); }
    } catch { /* the share sheet was closed */ }
  };

  const write = async () => {
    if (busy) return;
    setBusy(true);
    try { nav.openConversation(await writeToSeller(nav.userId, listing)); }
    catch { toast.error("Не удалось открыть чат: продавец ограничил личные сообщения"); }
    finally { setBusy(false); }
  };

  const addToCart = async () => {
    if (listing.sizes.length && !size) { toast.error("Выберите размер"); return; }
    if (listing.colors.length && !color) { toast.error("Выберите цвет"); return; }
    if (busy) return;
    setBusy(true);
    const { data: existing } = await supabase.from("cart_items").select("id,quantity").eq("listing_id", listing.id).eq("size", size).eq("color", color).maybeSingle();
    const { error } = existing
      ? await supabase.from("cart_items").update({ quantity: Math.min(max, 99, existing.quantity + quantity) }).eq("id", existing.id)
      : await supabase.from("cart_items").insert({ listing_id: listing.id, quantity, size, color } as never);
    setBusy(false);
    if (error) { toast.error(marketError(error.message)); return; }
    invalidate("cart");
    toast.success("Товар добавлен в корзину", { action: { label: "В корзину", onClick: () => nav.push({ name: "cart" }) } });
  };

  const chip = (active: boolean) => `rounded-full border px-3 py-1.5 text-xs font-medium ${active ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`;

  return (
    <ViewShell title={listing.title} onBack={nav.pop} testId="listing-page" actions={<>
      {own && <button type="button" aria-label="Редактировать объявление" onClick={() => nav.push({ name: "editor", id: listing.id })} className="grid h-10 w-10 place-items-center rounded-full bg-secondary/60"><Pencil size={17} /></button>}
      <button type="button" aria-label="Поделиться объявлением" onClick={share} className="grid h-10 w-10 place-items-center rounded-full bg-secondary/60"><Share2 size={17} /></button>
      <button type="button" aria-label={favorite ? "Убрать из избранного" : "В избранное"} aria-pressed={favorite} onClick={() => favorites.toggle(listing.id)} className="grid h-10 w-10 place-items-center rounded-full bg-secondary/60"><Heart size={17} className={favorite ? "fill-expense text-expense" : ""} /></button>
    </>}>
      <div className="relative">
        <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto" onScroll={(e) => setPhotoIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} data-testid="listing-gallery">
          {(listing.photos.length ? listing.photos : [null]).map((path, index) => (
            <button key={path ?? index} type="button" className="aspect-square w-full shrink-0 snap-center" aria-label={`Фото ${index + 1}`} onClick={async () => { if (path) setViewer(await photoUrl(path)); }}>
              <MarketPhoto path={path} alt={`${listing.title} — фото ${index + 1}`} className="h-full w-full" />
            </button>
          ))}
        </div>
        {listing.photos.length > 1 && <span className="absolute bottom-3 right-3 rounded-full bg-background/75 px-2.5 py-1 text-[11px] font-semibold backdrop-blur">{photoIndex + 1} / {listing.photos.length}</span>}
      </div>

      <div className="space-y-5 px-4 pt-4">
        <div>
          <p className="flex items-baseline gap-2"><span className="text-3xl font-extrabold text-foreground" data-testid="listing-page-price">{formatPrice(effectivePrice(listing))}</span>{off > 0 && <><span className="text-sm text-muted-foreground line-through">{formatPrice(listing.price)}</span><span className="rounded-full bg-expense/15 px-2 py-0.5 text-xs font-bold text-expense">−{off}%</span></>}</p>
          <h2 className="mt-1 text-lg font-semibold leading-snug text-foreground">{listing.title}</h2>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span>{categoryLabel(listing.category)}</span>
            {listing.region && <span className="inline-flex items-center gap-1"><MapPin size={12} />{listing.region}</span>}
            <span>{new Date(listing.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}</span>
            <span className="inline-flex items-center gap-1" data-testid="listing-views"><Eye size={12} />{listing.views_count}</span>
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-2xl bg-secondary/60 p-3"><p className="text-muted-foreground">Состояние</p><p className="mt-0.5 font-semibold text-foreground">{listing.condition === "new" ? "Новое" : "Б/у"}</p></div>
          <div className="rounded-2xl bg-secondary/60 p-3"><p className="text-muted-foreground">Наличие</p><p className={`mt-0.5 font-semibold ${available ? "text-income" : "text-expense"}`} data-testid="listing-stock">{!available ? "Нет в наличии" : listing.stock != null ? `В наличии: ${listing.stock}` : "В наличии"}</p></div>
        </div>

        {listing.sizes.length > 0 && <div className="space-y-2"><p className="text-xs font-medium text-muted-foreground">Размер</p><div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Размер">{listing.sizes.map((item) => <button key={item} type="button" role="radio" aria-checked={size === item} onClick={() => setSize(item)} className={chip(size === item)}>{item}</button>)}</div></div>}
        {listing.colors.length > 0 && <div className="space-y-2"><p className="text-xs font-medium text-muted-foreground">Цвет</p><div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Цвет">{listing.colors.map((item) => <button key={item} type="button" role="radio" aria-checked={color === item} onClick={() => setColor(item)} className={chip(color === item)}>{item}</button>)}</div></div>}

        {!own && (
          <div className="space-y-2">
            {listing.shop_id && available && (
              <div className="flex gap-2">
                <div className="flex items-center rounded-xl border border-border">
                  <button type="button" aria-label="Меньше" className="grid h-11 w-10 place-items-center" onClick={() => setQuantity(Math.max(1, quantity - 1))}><Minus size={15} /></button>
                  <span className="w-7 text-center text-sm font-semibold" data-testid="listing-quantity">{quantity}</span>
                  <button type="button" aria-label="Больше" className="grid h-11 w-10 place-items-center" onClick={() => setQuantity(Math.min(max, 99, quantity + 1))}><Plus size={15} /></button>
                </div>
                <button type="button" onClick={addToCart} disabled={busy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"><ShoppingBag size={17} /> В корзину</button>
              </div>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={write} disabled={busy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-semibold text-foreground disabled:opacity-50"><MessageCircle size={17} /> Написать продавцу</button>
              {shop && <button type="button" onClick={() => nav.push({ name: "shop", id: shop.id })} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-secondary py-3 text-sm font-semibold text-foreground"><Store size={17} /> Перейти в магазин</button>}
            </div>
          </div>
        )}

        {listing.description && <section className="space-y-1.5"><h3 className="text-sm font-semibold text-foreground">Описание</h3><p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 [overflow-wrap:anywhere]">{listing.description}</p></section>}

        {listing.attributes.length > 0 && (
          <section className="space-y-1.5"><h3 className="text-sm font-semibold text-foreground">Характеристики</h3>
            <dl className="divide-y divide-border rounded-2xl border border-border text-sm">{listing.attributes.map((row, index) => <div key={index} className="flex justify-between gap-4 px-3 py-2"><dt className="text-muted-foreground">{row.name}</dt><dd className="text-right font-medium text-foreground">{row.value}</dd></div>)}</dl>
          </section>
        )}

        {listing.delivery && <section className="space-y-1.5"><h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground"><Truck size={15} /> Доставка</h3><p className="whitespace-pre-wrap text-sm text-foreground/90">{listing.delivery}</p></section>}

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">Продавец</h3>
          {shop ? (
            <button type="button" onClick={() => nav.push({ name: "shop", id: shop.id })} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left" data-testid="listing-seller">
              <MarketPhoto path={shop.logo_path} alt={shop.name} className="h-12 w-12 rounded-xl" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-foreground">{shop.name}</span><span className="block truncate text-xs text-muted-foreground">@{shop.username}</span>
                <span className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">{shop.rating_count > 0 ? <><Star size={12} className="fill-gold text-gold" />{ratingText(shop.rating_avg, shop.rating_count)}</> : "Пока без отзывов"}</span></span>
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3" data-testid="listing-seller">
              <ChatAvatar path={seller?.avatar_url} name={personLabel(seller)} className="h-12 w-12" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-foreground">{personLabel(seller)}</span><span className="block text-xs text-muted-foreground">Частное объявление · отзывы доступны у магазинов</span></span>
            </div>
          )}
        </section>

        {shop && <section className="space-y-2"><h3 className="text-sm font-semibold text-foreground">Отзывы о продавце</h3><Reviews shopId={shop.id} limit={3} /></section>}

        {(others.data ?? []).filter((row) => row.id !== listing.id).length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">Другие объявления продавца</h3>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4">{(others.data ?? []).filter((row) => row.id !== listing.id).slice(0, 12).map((row) => <ListingCard key={row.id} className="w-36 shrink-0" listing={row} onOpen={() => nav.push({ name: "listing", id: row.id })} />)}</div>
          </section>
        )}

        {!own && <ReportButton target={{ listing_id: listing.id }} label="Пожаловаться на объявление" />}
        {listing.status !== "active" && <p className="rounded-xl bg-warning/10 p-3 text-xs text-warning">{listing.status === "blocked" ? "Объявление заблокировано модератором и не показывается покупателям." : "Объявление скрыто и не показывается покупателям."}</p>}
      </div>
      <PhotoViewer src={viewer} alt={listing.title} onClose={() => setViewer(null)} />
    </ViewShell>
  );
}
