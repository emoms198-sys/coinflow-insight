import { navigateToScreen } from "@/lib/navigation";
import type { MarketView } from "./api";

// Any screen can ask the chats section to open CUBE Market on a given view (a product card in a chat, the profile button, a shared link).
export const MARKET_OPEN_EVENT = "cube-market-open";
let pending: MarketView | "feed" | null = null;

export function openMarket(view: MarketView | "feed") {
  pending = view;
  navigateToScreen("chats");
  window.dispatchEvent(new Event(MARKET_OPEN_EVENT));
}

export function takeMarketRequest(): MarketView | "feed" | null {
  const view = pending;
  pending = null;
  return view;
}

/** A shared link (?listing= or ?shop=) becomes a market request once, then leaves the address bar. */
export function readMarketLink(): MarketView | null {
  const params = new URLSearchParams(window.location.search);
  const listing = params.get("listing");
  const shop = params.get("shop");
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const view: MarketView | null = listing && uuid.test(listing) ? { name: "listing", id: listing } : shop && uuid.test(shop) ? { name: "shop", id: shop } : null;
  if (listing || shop) {
    const url = new URL(window.location.href);
    url.searchParams.delete("listing"); url.searchParams.delete("shop");
    window.history.replaceState({}, "", url);
  }
  return view;
}
