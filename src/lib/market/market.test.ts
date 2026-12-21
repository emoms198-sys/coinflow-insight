import { describe, expect, it } from "vitest";
import { buyerCanCancel, canReview, discountPercent, effectivePrice, groupCart, inStock, listingProblems, lowStockListings, marketError, normalizeTheme, orderStep, ratingText, sellerNextStatuses, themeVars } from "./catalog";
import type { CartItem, Listing } from "./types";

const listing = (over: Partial<Listing>): Listing => ({ id: "l1", seller_id: "s", shop_id: "shop1", title: "Плед", description: "", category: "home", shop_category: "", price: 1000, discount_price: null, condition: "new", attributes: [], sizes: [], colors: [], stock: 5, delivery: "", region: "", photos: [], status: "active", in_feed: true, views_count: 0, created_at: "", shops: { id: "shop1", name: "Уют", username: "uyut", logo_path: null, rating_avg: 0, rating_count: 0, owner_id: "s" }, ...over });
const item = (over: Partial<CartItem>, l: Partial<Listing> = {}): CartItem => ({ id: "c", listing_id: "l1", quantity: 1, size: "", color: "", listings: listing(l), ...over });

describe("prices", () => {
  it("uses the discount price only when it is lower", () => {
    expect(effectivePrice({ price: 1000, discount_price: 800 })).toBe(800);
    expect(effectivePrice({ price: 1000, discount_price: 1200 })).toBe(1000);
    expect(effectivePrice({ price: 1000, discount_price: null })).toBe(1000);
    expect(discountPercent({ price: 1000, discount_price: 750 })).toBe(25);
    expect(discountPercent({ price: 1000, discount_price: null })).toBe(0);
  });
});

describe("cart", () => {
  it("splits orders between shops and totals each with discounts", () => {
    const groups = groupCart([
      item({ quantity: 2 }, { discount_price: 900 }),
      item({ id: "c2", listing_id: "l2" }, { id: "l2", shop_id: "shop2", price: 300, shops: { id: "shop2", name: "Чай", username: "tea", logo_path: null, rating_avg: 0, rating_count: 0, owner_id: "x" } }),
    ]);
    expect(groups.map((group) => [group.shopName, group.total])).toEqual([["Уют", 1800], ["Чай", 300]]);
  });
  it("flags unavailable products, short stock and a missing size", () => {
    expect(groupCart([item({ quantity: 6 })])[0].problems).toEqual(["«Плед»: в наличии 5"]);
    expect(groupCart([item({}, { status: "hidden" })])[0].problems[0]).toContain("недоступен");
    expect(groupCart([item({}, { sizes: ["M", "L"] })])[0].problems[0]).toContain("выберите размер");
    expect(groupCart([item({ size: "M" }, { sizes: ["M", "L"] })])[0].problems).toEqual([]);
  });
  it("treats untracked stock as available and zero as sold out", () => {
    expect(inStock({ stock: null, status: "active" })).toBe(true);
    expect(inStock({ stock: 0, status: "active" })).toBe(false);
    expect(inStock({ stock: 3, status: "archived" })).toBe(false);
  });
});

describe("orders", () => {
  it("lets the seller move forward or cancel, and never past the end", () => {
    expect(sellerNextStatuses("new")).toEqual(["confirmed", "cancelled"]);
    expect(sellerNextStatuses("ready")).toContain("completed");
    expect(sellerNextStatuses("completed")).toEqual([]);
    expect(sellerNextStatuses("cancelled")).toEqual([]);
  });
  it("lets the buyer cancel only before assembly", () => {
    expect(buyerCanCancel("new")).toBe(true);
    expect(buyerCanCancel("confirmed")).toBe(true);
    expect(buyerCanCancel("assembling")).toBe(false);
  });
  it("allows one review, only after completion", () => {
    expect(canReview({ status: "completed", reviews: [] })).toBe(true);
    expect(canReview({ status: "completed", reviews: [{ id: "r" }] })).toBe(false);
    expect(canReview({ status: "shipped", reviews: [] })).toBe(false);
    expect(orderStep("cancelled")).toBe(-1);
    expect(orderStep("completed")).toBe(5);
  });
});

describe("listing form and errors", () => {
  it("requires title, price, category and a photo", () => {
    expect(listingProblems({ title: "", price: "", discount: "", category: "", photos: [] })).toHaveLength(4);
    expect(listingProblems({ title: "Плед", price: "1000", discount: "1500", category: "home", photos: ["p"] })).toEqual(["Цена со скидкой должна быть меньше обычной"]);
    expect(listingProblems({ title: "Плед", price: "0", discount: "", category: "home", photos: ["p"] })).toEqual([]);
  });
  it("explains server refusals in plain words", () => {
    expect(marketError("MARKET_OUT_OF_STOCK:Плед")).toBe("Недостаточно товара в наличии: Плед");
    expect(marketError("MARKET_FORBIDDEN")).toContain("нельзя размещать");
    expect(marketError("boom")).toContain("Не удалось");
  });
});

describe("shop design", () => {
  it("falls back to the default look for unknown values", () => {
    const theme = normalizeTheme({ background: "nope", primary: "nope", cardSize: "huge" as never, banners: "x" as never });
    expect([theme.background, theme.primary, theme.cardSize, theme.banners]).toEqual(["midnight", "emerald", "large", []]);
    expect(themeVars(null)["--shop-primary"]).toBe("160 84% 42%");
  });
  it("derives light or dark mode from the chosen background", () => {
    expect(normalizeTheme({ background: "cream", mode: "dark" }).mode).toBe("light");
  });
});

describe("stock and rating", () => {
  it("lists active products at or below the threshold", () => {
    const rows = [{ stock: 2, status: "active" as const }, { stock: 9, status: "active" as const }, { stock: null, status: "active" as const }, { stock: 0, status: "archived" as const }];
    expect(lowStockListings(rows, 3)).toEqual([rows[0]]);
  });
  it("shows a rating only when there are real reviews", () => {
    expect(ratingText(0, 0)).toBeNull();
    expect(ratingText(4.5, 1)).toBe("4.5 · 1 отзыв");
    expect(ratingText(4, 3)).toBe("4.0 · 3 отзыва");
    expect(ratingText(5, 11)).toBe("5.0 · 11 отзывов");
  });
});
