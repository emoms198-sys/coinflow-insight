import { Package } from "lucide-react";
import { effectivePrice, formatPrice, orderStatusLabel } from "@/lib/market/catalog";
import type { Listing, OrderStatus } from "@/lib/market/types";
import { MarketPhoto } from "./photos";
import { openMarket } from "./open";

export interface MessageListing { position: number; listings: Pick<Listing, "id" | "title" | "price" | "discount_price" | "photos" | "status"> | null }
export interface MessageOrder { id: string; number: number; status: OrderStatus; total: number; shop_id: string; buyer_id: string }

/** Product cards inside a chat message or a community post; a tap opens the product in CUBE Market. */
export function ListingCards({ items, tone = "chat" }: { items?: MessageListing[] | null; tone?: "chat" | "post" }) {
  const rows = [...(items ?? [])].sort((a, b) => a.position - b.position);
  if (!rows.length) return null;
  return (
    <div className={tone === "post" && rows.length > 1 ? "grid grid-cols-2 gap-2" : "space-y-2"} data-testid="message-listings">
      {rows.map((row, index) => row.listings ? (
        <button key={row.listings.id} type="button" onClick={() => openMarket({ name: "listing", id: row.listings!.id })} data-testid="message-listing" data-title={row.listings.title}
          className={`w-full overflow-hidden rounded-xl border border-border bg-card text-left text-card-foreground ${tone === "post" && rows.length > 1 ? "" : "flex items-center gap-3 p-2"}`}>
          <MarketPhoto path={row.listings.photos[0]} alt={row.listings.title} className={tone === "post" && rows.length > 1 ? "aspect-square w-full" : "h-14 w-14 shrink-0 rounded-lg"} />
          <span className={`block min-w-0 ${tone === "post" && rows.length > 1 ? "p-2" : "flex-1"}`}>
            <span className="block truncate text-sm font-medium">{row.listings.title}</span>
            <span className="block text-sm font-extrabold text-primary">{formatPrice(effectivePrice(row.listings))}</span>
            {row.listings.status !== "active" && <span className="block text-[11px] text-muted-foreground">Снято с продажи</span>}
          </span>
        </button>
      ) : <p key={index} className="rounded-xl border border-border px-3 py-2 text-xs opacity-70">Товар больше недоступен</p>)}
    </div>
  );
}

/** An order card in the chat between buyer and seller; each side opens its own view of the order. */
export function OrderCard({ order, userId }: { order?: MessageOrder | null; userId: string }) {
  if (!order) return null;
  const buyer = order.buyer_id === userId;
  return (
    <button type="button" onClick={() => openMarket(buyer ? { name: "orders" } : { name: "business", tab: "orders" })} data-testid="message-order"
      className="mb-1 flex w-full items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-left text-card-foreground">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/15 text-primary"><Package size={18} /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Заказ №{order.number}</span><span className="block text-xs text-muted-foreground">{orderStatusLabel(order.status)} · {formatPrice(order.total)}</span></span>
      <span className="shrink-0 text-xs font-semibold text-primary">{buyer ? "Мой заказ" : "В кабинет"}</span>
    </button>
  );
}
