// Rules of CUBE Market that the interface shares with the server: categories, prices, order flow, shop themes.
import type { CartItem, FeedFilters, Listing, OrderStatus, ShopTheme } from "./types";

export const CATEGORIES = [
  { id: "clothes", label: "Одежда" }, { id: "shoes", label: "Обувь" }, { id: "electronics", label: "Электроника" },
  { id: "home", label: "Для дома" }, { id: "beauty", label: "Красота" }, { id: "sport", label: "Спорт" },
  { id: "kids", label: "Детям" }, { id: "food", label: "Продукты" }, { id: "auto", label: "Авто" },
  { id: "hobby", label: "Хобби" }, { id: "services", label: "Услуги" }, { id: "other", label: "Другое" },
] as const;

export const categoryLabel = (id: string) => CATEGORIES.find((category) => category.id === id)?.label ?? "Другое";

export const EMPTY_FILTERS: FeedFilters = { query: "", category: "", region: "", condition: "", minPrice: "", maxPrice: "", shopsOnly: false, delivery: false, sort: "new" };

export const SORTS: { id: FeedFilters["sort"]; label: string }[] = [
  { id: "new", label: "Сначала новые" }, { id: "cheap", label: "Дешевле" }, { id: "expensive", label: "Дороже" }, { id: "popular", label: "Популярные" },
];

export function activeFilterCount(filters: FeedFilters): number {
  return [filters.region.trim(), filters.condition, filters.minPrice, filters.maxPrice, filters.shopsOnly, filters.delivery].filter(Boolean).length;
}

/** The price a buyer pays: the discount price when it is set and lower. */
export function effectivePrice(listing: Pick<Listing, "price" | "discount_price">): number {
  const discount = listing.discount_price;
  return discount != null && discount >= 0 && discount < listing.price ? Number(discount) : Number(listing.price);
}

export function discountPercent(listing: Pick<Listing, "price" | "discount_price">): number {
  const price = Number(listing.price);
  const pay = effectivePrice(listing);
  return price > 0 && pay < price ? Math.round((1 - pay / price) * 100) : 0;
}

export const formatPrice = (value: number) => `${Math.round(Number(value || 0)).toLocaleString("ru-RU")} ₽`;

export function inStock(listing: Pick<Listing, "stock" | "status">): boolean {
  return listing.status === "active" && (listing.stock == null || listing.stock > 0);
}

export interface CartGroup { shopId: string; shopName: string; items: CartItem[]; total: number; problems: string[] }

/** The cart split by shop: every shop gets its own order with its own total. */
export function groupCart(items: CartItem[]): CartGroup[] {
  const groups = new Map<string, CartGroup>();
  for (const item of items) {
    const listing = item.listings;
    if (!listing?.shop_id) continue;
    const group = groups.get(listing.shop_id) ?? { shopId: listing.shop_id, shopName: listing.shops?.name ?? "Магазин", items: [], total: 0, problems: [] };
    group.items.push(item);
    group.total += effectivePrice(listing) * item.quantity;
    if (listing.status !== "active") group.problems.push(`«${listing.title}» сейчас недоступен`);
    else if (listing.stock != null && listing.stock < item.quantity) group.problems.push(`«${listing.title}»: в наличии ${listing.stock}`);
    if (listing.sizes.length && !listing.sizes.includes(item.size)) group.problems.push(`«${listing.title}»: выберите размер`);
    if (listing.colors.length && !listing.colors.includes(item.color)) group.problems.push(`«${listing.title}»: выберите цвет`);
    groups.set(listing.shop_id, group);
  }
  return [...groups.values()];
}

export const ORDER_STATUSES: { id: OrderStatus; label: string }[] = [
  { id: "new", label: "Новый" }, { id: "confirmed", label: "Подтверждён" }, { id: "assembling", label: "Собирается" },
  { id: "ready", label: "Готов к выдаче" }, { id: "shipped", label: "Отправлен" }, { id: "completed", label: "Выполнен" }, { id: "cancelled", label: "Отменён" },
];
export const orderStatusLabel = (status: string) => ORDER_STATUSES.find((item) => item.id === status)?.label ?? status;

/** Statuses the seller may move an order to; mirrors update_order_status on the server. */
export function sellerNextStatuses(status: OrderStatus): OrderStatus[] {
  switch (status) {
    case "new": return ["confirmed", "cancelled"];
    case "confirmed": return ["assembling", "cancelled"];
    case "assembling": return ["ready", "shipped", "cancelled"];
    case "ready": return ["shipped", "completed", "cancelled"];
    case "shipped": return ["completed", "cancelled"];
    default: return [];
  }
}
export const buyerCanCancel = (status: OrderStatus) => status === "new" || status === "confirmed";
export const canReview = (order: { status: OrderStatus; reviews?: unknown }) => order.status === "completed" && !(Array.isArray(order.reviews) ? order.reviews.length : order.reviews);
/** Position of an order on the progress line, or -1 when cancelled. */
export const orderStep = (status: OrderStatus) => status === "cancelled" ? -1 : ["new", "confirmed", "assembling", "ready", "shipped", "completed"].indexOf(status);

const ERRORS: [RegExp, (detail: string) => string][] = [
  [/MARKET_FORBIDDEN/, () => "Такой товар или услугу нельзя размещать в CUBE Market"],
  [/MARKET_TOO_MANY/, () => "Слишком много действий за короткое время. Попробуйте позже"],
  [/MARKET_BLOCKED/, () => "Объявление заблокировано модератором"],
  [/MARKET_OUT_OF_STOCK:(.*)/, (title) => `Недостаточно товара в наличии: ${title}`],
  [/MARKET_UNAVAILABLE:(.*)/, (title) => `Товар сейчас недоступен${title ? `: ${title}` : ""}`],
  [/MARKET_CHOOSE_SIZE:(.*)/, (title) => `Выберите размер: ${title}`],
  [/MARKET_CHOOSE_COLOR:(.*)/, (title) => `Выберите цвет: ${title}`],
  [/MARKET_EMPTY_CART/, () => "В корзине нет товаров этого магазина"],
  [/MARKET_OWN_SHOP/, () => "Нельзя оформить заказ в собственном магазине"],
  [/MARKET_SHOP_UNAVAILABLE/, () => "Магазин сейчас недоступен"],
  [/MARKET_BAD_STATUS/, () => "Этот статус сейчас недоступен для заказа"],
  [/MARKET_REVIEW_NOT_COMPLETED/, () => "Отзыв можно оставить после выполнения заказа"],
  [/MARKET_REVIEW_EXISTS/, () => "Отзыв на этот заказ уже оставлен"],
  [/shops_username_idx|duplicate key.*username/, () => "Такой username магазина уже занят"],
  [/shops_owner_id_key/, () => "У вас уже есть магазин"],
  [/discount_price/, () => "Цена со скидкой должна быть меньше обычной цены"],
];
/** A plain Russian explanation for a failed market action. */
export function marketError(message: string | undefined | null): string {
  const text = message ?? "";
  for (const [pattern, explain] of ERRORS) { const match = text.match(pattern); if (match) return explain((match[1] ?? "").trim()); }
  return "Не удалось выполнить действие. Попробуйте ещё раз";
}

export const isValidShopUsername = (value: string) => /^[a-z0-9_]{3,30}$/.test(value);

export interface ListingDraft { title: string; price: string; discount: string; category: string; photos: string[] }
export function listingProblems(draft: ListingDraft): string[] {
  const problems: string[] = [];
  const price = Number(draft.price);
  if (draft.title.trim().length < 3) problems.push("Название — не короче 3 символов");
  if (draft.price === "" || !(price >= 0)) problems.push("Укажите цену");
  if (draft.discount !== "" && !(Number(draft.discount) >= 0 && Number(draft.discount) < price)) problems.push("Цена со скидкой должна быть меньше обычной");
  if (!draft.category) problems.push("Выберите категорию");
  if (!draft.photos.length) problems.push("Добавьте хотя бы одно фото");
  return problems;
}

// ===== Shop design =====
export const SHOP_BACKGROUNDS: Record<string, { label: string; mode: "dark" | "light"; bg: string; card: string; fg: string; muted: string }> = {
  midnight: { label: "Чёрно-синий", mode: "dark", bg: "222 47% 6%", card: "222 40% 11%", fg: "210 40% 98%", muted: "217 20% 65%" },
  black: { label: "Чёрный", mode: "dark", bg: "0 0% 4%", card: "0 0% 9%", fg: "0 0% 98%", muted: "0 0% 62%" },
  graphite: { label: "Графит", mode: "dark", bg: "220 9% 12%", card: "220 9% 17%", fg: "210 20% 96%", muted: "218 11% 65%" },
  forest: { label: "Ночной лес", mode: "dark", bg: "160 35% 6%", card: "160 28% 11%", fg: "150 30% 96%", muted: "155 14% 62%" },
  plum: { label: "Слива", mode: "dark", bg: "275 35% 8%", card: "275 28% 13%", fg: "280 30% 97%", muted: "275 14% 66%" },
  white: { label: "Белый", mode: "light", bg: "0 0% 100%", card: "210 20% 97%", fg: "222 47% 11%", muted: "215 16% 42%" },
  cream: { label: "Кремовый", mode: "light", bg: "40 40% 96%", card: "40 35% 91%", fg: "30 25% 14%", muted: "30 12% 40%" },
  mist: { label: "Туман", mode: "light", bg: "210 30% 96%", card: "210 30% 100%", fg: "220 35% 14%", muted: "215 15% 42%" },
};
export const SHOP_COLORS: Record<string, { label: string; hsl: string }> = {
  emerald: { label: "Изумруд", hsl: "160 84% 42%" }, amber: { label: "Янтарь", hsl: "38 95% 52%" }, coral: { label: "Коралл", hsl: "12 88% 60%" },
  rose: { label: "Роза", hsl: "340 82% 60%" }, violet: { label: "Фиолет", hsl: "262 83% 66%" }, sky: { label: "Небо", hsl: "200 95% 55%" },
  blue: { label: "Синий", hsl: "221 83% 60%" }, lime: { label: "Лайм", hsl: "84 75% 48%" }, gold: { label: "Золото", hsl: "45 90% 55%" }, slate: { label: "Сталь", hsl: "215 20% 60%" },
};
const BASE: ShopTheme = { template: "emerald-night", mode: "dark", background: "midnight", primary: "emerald", accent: "gold", cardStyle: "glass", cardSize: "large", categoriesLayout: "chips", banners: [], featured: [] };
export const SHOP_TEMPLATES: { id: string; label: string; theme: Partial<ShopTheme> }[] = [
  { id: "emerald-night", label: "Изумрудная ночь", theme: {} },
  { id: "amber-noir", label: "Янтарный нуар", theme: { background: "black", primary: "amber", accent: "coral", cardStyle: "solid" } },
  { id: "ocean", label: "Океан", theme: { background: "graphite", primary: "sky", accent: "blue", cardStyle: "glass", cardSize: "medium" } },
  { id: "velvet", label: "Бархат", theme: { background: "plum", primary: "rose", accent: "violet", cardStyle: "glass" } },
  { id: "minimal", label: "Светлый минимализм", theme: { mode: "light", background: "white", primary: "blue", accent: "slate", cardStyle: "outline", cardSize: "medium", categoriesLayout: "tabs" } },
  { id: "boutique", label: "Бутик", theme: { mode: "light", background: "cream", primary: "coral", accent: "gold", cardStyle: "solid", categoriesLayout: "grid" } },
];
export const DEFAULT_THEME: ShopTheme = BASE;

/** A stored theme with every missing or unknown value replaced by the default, so a shop page always renders. */
export function normalizeTheme(raw: Partial<ShopTheme> | null | undefined): ShopTheme {
  const theme = { ...BASE, ...(raw ?? {}) };
  if (!SHOP_BACKGROUNDS[theme.background]) theme.background = BASE.background;
  if (!SHOP_COLORS[theme.primary]) theme.primary = BASE.primary;
  if (!SHOP_COLORS[theme.accent]) theme.accent = BASE.accent;
  if (!["glass", "solid", "outline"].includes(theme.cardStyle)) theme.cardStyle = BASE.cardStyle;
  if (!["large", "medium", "compact"].includes(theme.cardSize)) theme.cardSize = BASE.cardSize;
  if (!["chips", "tabs", "grid"].includes(theme.categoriesLayout)) theme.categoriesLayout = BASE.categoriesLayout;
  theme.mode = SHOP_BACKGROUNDS[theme.background].mode;
  theme.banners = Array.isArray(theme.banners) ? theme.banners.filter((banner) => banner && typeof banner.title === "string").slice(0, 3) : [];
  theme.featured = Array.isArray(theme.featured) ? theme.featured.filter((id) => typeof id === "string").slice(0, 8) : [];
  return theme;
}

/** CSS variables that paint a shop page in its owner's design. */
export function themeVars(raw: Partial<ShopTheme> | null | undefined): Record<string, string> {
  const theme = normalizeTheme(raw);
  const background = SHOP_BACKGROUNDS[theme.background];
  return { "--shop-bg": background.bg, "--shop-card": background.card, "--shop-fg": background.fg, "--shop-muted": background.muted, "--shop-primary": SHOP_COLORS[theme.primary].hsl, "--shop-accent": SHOP_COLORS[theme.accent].hsl };
}

export function lowStockListings<T extends Pick<Listing, "stock" | "status">>(listings: T[], threshold: number): T[] {
  return listings.filter((listing) => listing.status === "active" && listing.stock != null && listing.stock <= threshold);
}

export function ratingText(avg: number, count: number): string | null {
  return count > 0 ? `${Number(avg).toFixed(1)} · ${count} ${count % 10 === 1 && count % 100 !== 11 ? "отзыв" : count % 10 >= 2 && count % 10 <= 4 && (count % 100 < 12 || count % 100 > 14) ? "отзыва" : "отзывов"}` : null;
}
