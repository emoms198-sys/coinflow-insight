import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { Clock, Heart, Phone, Star, Truck, Wallet } from "lucide-react";
import type { Listing, Shop, ShopTheme } from "@/lib/market/types";
import { discountPercent, effectivePrice, formatPrice, inStock, normalizeTheme, ratingText, themeVars } from "@/lib/market/catalog";
import { MarketPhoto } from "./photos";

function ProductCard({ listing, theme, favorite, onOpen, onFavorite, wide }: { listing: Listing; theme: ShopTheme; favorite?: boolean; onOpen?: () => void; onFavorite?: () => void; wide?: boolean }) {
  const off = discountPercent(listing);
  const compact = theme.cardSize === "compact" && !wide;
  return (
    <article className={`shop-card shop-card-${theme.cardStyle} relative ${wide ? "w-56 shrink-0" : ""}`} data-testid="shop-product" data-title={listing.title}>
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Открыть: ${listing.title}`}>
        <div className={`relative w-full overflow-hidden ${theme.cardSize === "large" || wide ? "aspect-[3/4]" : "aspect-square"}`}>
          <MarketPhoto path={listing.photos[0]} alt={listing.title} className="h-full w-full" />
          {off > 0 && <span className="shop-btn absolute left-2 top-2 !px-2 !py-0.5 !text-[10px]">−{off}%</span>}
          {!inStock(listing) && <span className="absolute inset-x-0 bottom-0 py-1 text-center text-[10px] font-semibold" style={{ background: "hsl(var(--shop-bg) / 0.8)" }}>Нет в наличии</span>}
        </div>
        <div className={compact ? "p-2" : "p-3"}>
          <p className={`line-clamp-2 leading-tight ${compact ? "text-[11px]" : "text-sm font-medium"}`}>{listing.title}</p>
          <p className="mt-1 flex items-baseline gap-1.5"><span className={`shop-primary font-extrabold ${compact ? "text-xs" : "text-base"}`}>{formatPrice(effectivePrice(listing))}</span>{off > 0 && !compact && <span className="shop-muted text-[11px] line-through">{formatPrice(listing.price)}</span>}</p>
        </div>
      </button>
      {onFavorite && <button type="button" onClick={onFavorite} aria-pressed={!!favorite} aria-label={favorite ? `Убрать из избранного: ${listing.title}` : `В избранное: ${listing.title}`} className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full backdrop-blur" style={{ background: "hsl(var(--shop-bg) / 0.6)" }}><Heart size={15} className={favorite ? "shop-primary fill-current" : ""} /></button>}
    </article>
  );
}

/** The public face of a shop, painted with its owner's theme. The designer renders the same component as its preview. */
export function ShopStorefront({ shop, listings, theme: themeOverride, favorites, onOpenListing, onFavorite, actions, footer, coverPath }: {
  shop: Shop; listings: Listing[]; theme?: Partial<ShopTheme>; favorites?: Set<string>; onOpenListing?: (id: string) => void; onFavorite?: (id: string) => void; actions?: ReactNode; footer?: ReactNode; coverPath?: string | null;
}) {
  const theme = useMemo(() => normalizeTheme(themeOverride ?? shop.theme), [themeOverride, shop.theme]);
  const [category, setCategory] = useState("");
  const categories = useMemo(() => [...new Set(listings.map((listing) => listing.shop_category).filter(Boolean))], [listings]);
  const shown = category ? listings.filter((listing) => listing.shop_category === category) : listings;
  const featured = theme.featured.map((id) => listings.find((listing) => listing.id === id)).filter((listing): listing is Listing => !!listing);
  const cover = coverPath === undefined ? shop.cover_path : coverPath;
  const info = [
    { icon: Clock, label: "График работы", text: shop.working_hours }, { icon: Phone, label: "Контакты", text: shop.contacts },
    { icon: Truck, label: "Доставка", text: shop.delivery_terms }, { icon: Wallet, label: "Оплата", text: shop.payment_terms },
  ].filter((row) => row.text.trim());
  const grid = theme.cardSize === "compact" ? "grid-cols-3 gap-2" : "grid-cols-2 gap-3";

  return (
    <div className="shop-surface min-h-full pb-6" style={themeVars(theme) as CSSProperties} data-testid="shop-storefront" data-template={theme.template} data-background={theme.background} data-primary={theme.primary}>
      <div className="relative h-40 w-full overflow-hidden">
        {cover ? <MarketPhoto path={cover} alt={`Обложка магазина ${shop.name}`} className="h-full w-full" /> : <div className="h-full w-full" style={{ background: "linear-gradient(135deg, hsl(var(--shop-primary) / 0.55), hsl(var(--shop-accent) / 0.35))" }} />}
        <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, transparent 30%, hsl(var(--shop-bg)))" }} />
      </div>
      <div className="-mt-12 space-y-5 px-4">
        <div className="relative flex items-end gap-3">
          <div className="shop-glow h-20 w-20 shrink-0 overflow-hidden rounded-3xl" style={{ background: "hsl(var(--shop-card))" }}>
            {shop.logo_path ? <MarketPhoto path={shop.logo_path} alt={`Логотип ${shop.name}`} className="h-full w-full" /> : <div className="shop-primary grid h-full w-full place-items-center text-3xl font-extrabold">{shop.name.trim().slice(0, 1).toUpperCase()}</div>}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <h2 className="truncate text-xl font-extrabold leading-tight" data-testid="shop-name">{shop.name}</h2>
            <p className="shop-muted truncate text-xs">@{shop.username}</p>
            <p className="shop-muted mt-0.5 flex items-center gap-1 text-xs" data-testid="shop-rating">{shop.rating_count > 0 ? <><Star size={12} className="shop-accent fill-current" />{ratingText(shop.rating_avg, shop.rating_count)}</> : "Пока без отзывов"}</p>
          </div>
        </div>
        {shop.description && <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{shop.description}</p>}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}

        {info.length > 0 && <div className="grid grid-cols-2 gap-2">{info.map((row) => <div key={row.label} className={`shop-card shop-card-${theme.cardStyle} p-3`}><p className="shop-muted flex items-center gap-1.5 text-[11px]"><row.icon size={12} />{row.label}</p><p className="mt-1 whitespace-pre-wrap text-xs [overflow-wrap:anywhere]">{row.text}</p></div>)}</div>}

        {theme.banners.map((banner, index) => (
          <div key={index} className="shop-card relative p-4" style={{ background: "linear-gradient(120deg, hsl(var(--shop-primary) / 0.28), hsl(var(--shop-accent) / 0.14))" }} data-testid="shop-banner">
            <p className="text-base font-extrabold">{banner.title}</p>{banner.text && <p className="shop-muted mt-0.5 text-xs">{banner.text}</p>}
          </div>
        ))}

        {featured.length > 0 && (
          <section className="space-y-2" data-testid="shop-featured">
            <h3 className="text-sm font-bold">Рекомендуем</h3>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">{featured.map((listing) => <ProductCard key={listing.id} wide listing={listing} theme={theme} favorite={favorites?.has(listing.id)} onOpen={() => onOpenListing?.(listing.id)} onFavorite={onFavorite ? () => onFavorite(listing.id) : undefined} />)}</div>
          </section>
        )}

        <section className="space-y-3">
          <h3 className="text-sm font-bold">Каталог</h3>
          {categories.length > 0 && (theme.categoriesLayout === "grid" ? (
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Категории магазина">
              {["", ...categories].map((item) => <button key={item} type="button" role="tab" aria-selected={category === item} onClick={() => setCategory(item)} className={`shop-card shop-card-${theme.cardStyle} px-3 py-3 text-left text-xs font-semibold ${category === item ? "shop-glow shop-primary" : ""}`}>{item || "Все товары"}</button>)}
            </div>
          ) : (
            <div className={`no-scrollbar -mx-4 flex overflow-x-auto px-4 ${theme.categoriesLayout === "tabs" ? "gap-5 border-b" : "gap-2"}`} style={theme.categoriesLayout === "tabs" ? { borderColor: "hsl(var(--shop-fg) / 0.12)" } : undefined} role="tablist" aria-label="Категории магазина">
              {["", ...categories].map((item) => theme.categoriesLayout === "tabs"
                ? <button key={item} type="button" role="tab" aria-selected={category === item} onClick={() => setCategory(item)} className={`shrink-0 border-b-2 pb-2 text-sm font-semibold ${category === item ? "shop-primary" : "shop-muted border-transparent"}`} style={category === item ? { borderColor: "hsl(var(--shop-primary))" } : undefined}>{item || "Все"}</button>
                : <button key={item} type="button" role="tab" aria-selected={category === item} onClick={() => setCategory(item)} className={`shop-chip ${category === item ? "shop-chip-on" : ""}`}>{item || "Все"}</button>)}
            </div>
          ))}
          <div className={`grid ${grid}`} data-testid="shop-grid" data-size={theme.cardSize}>
            {shown.map((listing) => <ProductCard key={listing.id} listing={listing} theme={theme} favorite={favorites?.has(listing.id)} onOpen={() => onOpenListing?.(listing.id)} onFavorite={onFavorite ? () => onFavorite(listing.id) : undefined} />)}
          </div>
          {shown.length === 0 && <p className="shop-muted py-8 text-center text-sm">В каталоге пока нет товаров</p>}
        </section>
        {footer}
      </div>
    </div>
  );
}
