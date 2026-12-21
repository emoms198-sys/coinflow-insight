import { Heart, MapPin, Star } from "lucide-react";
import type { Listing } from "@/lib/market/types";
import { discountPercent, effectivePrice, formatPrice, inStock } from "@/lib/market/catalog";
import { MarketPhoto } from "./photos";

/** A product tile for the two-column feed: photo, price, title, place, seller rating and the favourite button. */
export function ListingCard({ listing, favorite, onOpen, onFavorite, className }: { listing: Listing; favorite?: boolean; onOpen: () => void; onFavorite?: () => void; className?: string }) {
  const off = discountPercent(listing);
  const shop = listing.shops;
  return (
    <article className={`group relative overflow-hidden rounded-2xl border border-border bg-card ${className ?? ""}`} data-testid="listing-card" data-title={listing.title}>
      <button type="button" onClick={onOpen} className="block w-full text-left" aria-label={`Открыть: ${listing.title}`}>
        <div className="relative aspect-[4/5] w-full overflow-hidden">
          <MarketPhoto path={listing.photos[0]} alt={listing.title} className="h-full w-full transition-transform duration-500 group-hover:scale-105" />
          {off > 0 && <span className="absolute left-2 top-2 rounded-full bg-expense px-2 py-0.5 text-[10px] font-bold text-primary-foreground">−{off}%</span>}
          {!inStock(listing) && <span className="absolute inset-x-0 bottom-0 bg-background/80 py-1 text-center text-[10px] font-semibold text-muted-foreground">Нет в наличии</span>}
        </div>
        <div className="space-y-1 p-2.5">
          <p className="flex items-baseline gap-1.5">
            <span className="text-[15px] font-extrabold text-foreground" data-testid="listing-price">{formatPrice(effectivePrice(listing))}</span>
            {off > 0 && <span className="text-[11px] text-muted-foreground line-through">{formatPrice(listing.price)}</span>}
          </p>
          <p className="line-clamp-2 min-h-[2.25rem] text-xs leading-tight text-foreground">{listing.title}</p>
          <p className="flex items-center gap-1 truncate text-[10px] text-muted-foreground">
            {listing.region ? <><MapPin size={10} className="shrink-0" /><span className="truncate">{listing.region}</span></> : <span>{shop ? shop.name : "Частное объявление"}</span>}
          </p>
          {shop && shop.rating_count > 0 && <p className="flex items-center gap-1 text-[10px] text-muted-foreground"><Star size={10} className="fill-gold text-gold" />{Number(shop.rating_avg).toFixed(1)} · {shop.name}</p>}
        </div>
      </button>
      {onFavorite && (
        <button type="button" onClick={onFavorite} aria-pressed={!!favorite} aria-label={favorite ? `Убрать из избранного: ${listing.title}` : `В избранное: ${listing.title}`}
          className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-background/70 text-foreground backdrop-blur">
          <Heart size={15} className={favorite ? "fill-expense text-expense" : ""} />
        </button>
      )}
    </article>
  );
}
