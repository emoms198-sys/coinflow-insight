import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Heart, Package, Plus, Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Store, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { CATEGORIES, EMPTY_FILTERS, SORTS, activeFilterCount } from "@/lib/market/catalog";
import type { FeedFilters, Listing } from "@/lib/market/types";
import { LISTING_SELECT, MarketNavContext, useCart, useFavorites, useFeed, useMyShop, type MarketView } from "./api";
import { ListingCard } from "./ListingCard";
import ListingPage from "./ListingPage";
import ListingEditor from "./ListingEditor";
import ShopPage from "./ShopPage";
import ShopSetup from "./ShopSetup";
import ShopDesigner from "./ShopDesigner";
import CartView from "./CartView";
import OrdersView from "./OrdersView";
import Business from "./Business";
import Moderation from "./Moderation";

const PAGE = 20;

/** Products close to what the user saved; without favourites, the most viewed ones. */
function useRecommendations(userId: string, favorites: { listing_id: string; listings: Listing | null }[]) {
  const categories = [...new Set(favorites.map((row) => row.listings?.category).filter(Boolean))] as string[];
  const exclude = favorites.map((row) => row.listing_id);
  return useQuery({
    queryKey: ["market", "recommend", userId, categories, exclude.length],
    enabled: !!userId,
    queryFn: async () => {
      let q = supabase.from("listings").select(LISTING_SELECT).eq("status", "active").eq("in_feed", true).neq("seller_id", userId);
      if (categories.length) q = q.in("category", categories);
      const { data, error } = await q.order("views_count", { ascending: false }).order("id").limit(12 + exclude.length);
      if (error) throw error;
      return { rows: ((data ?? []) as unknown as Listing[]).filter((row) => !exclude.includes(row.id)).slice(0, 10), personal: categories.length > 0 };
    },
  });
}

export default function MarketHome({ userId, tabs, onOpenConversation, onOpenCommunity, initial, onInitialUsed }: { userId: string; tabs: ReactNode; onOpenConversation: (id: string) => void; onOpenCommunity: (id: string) => void; initial?: MarketView | null; onInitialUsed?: () => void }) {
  const [stack, setStack] = useState<MarketView[]>(initial ? [initial] : []);
  const [filters, setFilters] = useState<FeedFilters>(EMPTY_FILTERS);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => { if (initial) { setStack([initial]); onInitialUsed?.(); } }, [initial, onInitialUsed]);
  useEffect(() => { const timer = window.setTimeout(() => { setFilters((prev) => ({ ...prev, query: search })); setLimit(PAGE); }, 300); return () => window.clearTimeout(timer); }, [search]);

  const nav = useMemo(() => ({ userId, push: (view: MarketView) => setStack((prev) => [...prev, view]), pop: () => setStack((prev) => prev.slice(0, -1)), openConversation: onOpenConversation, openCommunity: onOpenCommunity }), [userId, onOpenConversation, onOpenCommunity]);
  const feed = useFeed(filters, limit);
  const favorites = useFavorites();
  const cart = useCart();
  const myShop = useMyShop(userId);
  const recommended = useRecommendations(userId, favorites.rows);
  const moderator = useQuery({ queryKey: ["market", "moderator", userId], enabled: !!userId, queryFn: async () => { const { data } = await supabase.rpc("is_market_moderator", { _uid: userId }); return !!data; } });

  const set = (patch: Partial<FeedFilters>) => { setFilters((prev) => ({ ...prev, ...patch })); setLimit(PAGE); };
  const cartCount = (cart.data ?? []).reduce((sum, item) => sum + item.quantity, 0);
  const filterCount = activeFilterCount(filters);
  const plain = !filters.query && !filters.category && filterCount === 0 && !onlyFavorites;
  const rows = onlyFavorites ? favorites.rows.map((row) => row.listings).filter((row): row is Listing => !!row && row.status === "active") : feed.data?.rows ?? [];
  const top = stack[stack.length - 1];

  const view = !top ? null
    : top.name === "listing" ? <ListingPage key={top.id} id={top.id} />
    : top.name === "editor" ? <ListingEditor key={top.id ?? "new"} id={top.id} shopId={top.shopId} />
    : top.name === "shop" ? <ShopPage key={top.id} id={top.id} />
    : top.name === "shopSetup" ? <ShopSetup />
    : top.name === "designer" ? <ShopDesigner />
    : top.name === "cart" ? <CartView />
    : top.name === "orders" ? <OrdersView />
    : top.name === "business" ? <Business initialTab={top.tab} />
    : <Moderation />;

  const iconButton = "relative grid h-10 w-10 place-items-center rounded-full bg-secondary/60 text-foreground hover:bg-secondary";

  return (
    <MarketNavContext.Provider value={nav}>
      {view ? <div className="h-full min-h-0" data-testid="market-view" data-view={top!.name}>{view}</div> : (
        <div className="relative flex h-full min-h-0 flex-col bg-background" data-testid="market-home">
          <header className="shrink-0 space-y-3 px-4 pb-2 pt-6">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight">CUBE Market</h1><p className="truncate text-xs text-muted-foreground">Объявления и магазины пользователей CUBE</p></div>
              <div className="flex shrink-0 gap-1.5">
                {moderator.data && <button type="button" className={iconButton} aria-label="Модерация" onClick={() => nav.push({ name: "moderation" })}><ShieldCheck size={18} /></button>}
                <button type="button" className={iconButton} aria-label="Мои заказы" onClick={() => nav.push({ name: "orders" })}><Package size={18} /></button>
                <button type="button" className={iconButton} aria-label="Корзина" onClick={() => nav.push({ name: "cart" })}><ShoppingBag size={18} />{cartCount > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground" data-testid="cart-count">{cartCount}</span>}</button>
              </div>
            </div>
            {tabs}
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1"><Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><input className="market-input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск товаров и услуг" aria-label="Поиск объявлений" /></div>
              <button type="button" className={iconButton + " h-[42px] w-[42px] rounded-xl"} aria-label="Фильтры" onClick={() => setFiltersOpen(true)}><SlidersHorizontal size={17} />{filterCount > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">{filterCount}</span>}</button>
              <button type="button" className={`${iconButton} h-[42px] w-[42px] rounded-xl ${onlyFavorites ? "!bg-expense/15 text-expense" : ""}`} aria-label="Избранное" aria-pressed={onlyFavorites} onClick={() => setOnlyFavorites(!onlyFavorites)}><Heart size={17} className={onlyFavorites ? "fill-expense" : ""} /></button>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto pb-28">
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2" role="tablist" aria-label="Категории">
              <button type="button" role="tab" aria-selected={!filters.category} onClick={() => set({ category: "" })} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${!filters.category ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>Все</button>
              {CATEGORIES.map((category) => <button key={category.id} type="button" role="tab" aria-selected={filters.category === category.id} onClick={() => set({ category: category.id })} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${filters.category === category.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{category.label}</button>)}
            </div>

            <div className="px-4 pt-1">
              <button type="button" onClick={() => nav.push(myShop.data ? { name: "business" } : { name: "shopSetup" })} disabled={myShop.isLoading} className="flex w-full items-center gap-3 rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/15 to-transparent p-3 text-left" data-testid="my-shop-entry">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/20 text-primary"><Store size={19} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-foreground">{myShop.data ? myShop.data.shop.name : "Создать магазин"}</span><span className="block truncate text-[11px] text-muted-foreground">{myShop.data ? "Мой магазин и кабинет CUBE Business" : "Бесплатно: витрина, каталог, заказы и аналитика"}</span></span>
              </button>
            </div>

            {plain && (recommended.data?.rows.length ?? 0) > 0 && (
              <section className="pt-4" data-testid="market-recommended">
                <h2 className="px-4 text-sm font-semibold text-foreground">{recommended.data!.personal ? "Рекомендуем вам" : "Популярное"}</h2>
                <div className="no-scrollbar flex gap-3 overflow-x-auto px-4 py-2">
                  {recommended.data!.rows.map((listing) => <ListingCard key={listing.id} className="w-36 shrink-0" listing={listing} favorite={favorites.ids.has(listing.id)} onFavorite={() => favorites.toggle(listing.id)} onOpen={() => nav.push({ name: "listing", id: listing.id })} />)}
                </div>
              </section>
            )}

            <section className="px-4 pt-3">
              <div className="mb-2 flex items-center justify-between"><h2 className="text-sm font-semibold text-foreground">{onlyFavorites ? "Избранное" : "Объявления"}</h2><span className="text-[11px] text-muted-foreground">{SORTS.find((sort) => sort.id === filters.sort)?.label}</span></div>
              {feed.isError && !onlyFavorites && <p className="rounded-2xl border border-border p-4 text-center text-sm text-muted-foreground">Не удалось загрузить объявления. <button type="button" className="font-semibold text-primary" onClick={() => feed.refetch()}>Повторить</button></p>}
              <div className="grid grid-cols-2 gap-3" data-testid="market-grid">
                {rows.map((listing) => <ListingCard key={listing.id} listing={listing} favorite={favorites.ids.has(listing.id)} onFavorite={() => favorites.toggle(listing.id)} onOpen={() => nav.push({ name: "listing", id: listing.id })} />)}
                {feed.isLoading && !onlyFavorites && Array.from({ length: 4 }).map((_, i) => <div key={i} className="aspect-[4/6] animate-pulse rounded-2xl bg-secondary" />)}
              </div>
              {!feed.isLoading && rows.length === 0 && !feed.isError && <p className="py-12 text-center text-sm text-muted-foreground" data-testid="market-empty">{onlyFavorites ? "В избранном пока пусто" : plain ? "Объявлений пока нет — разместите первое" : "По этим условиям ничего не найдено"}</p>}
              {!onlyFavorites && feed.data?.more && <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-4 w-full rounded-xl bg-secondary py-2.5 text-sm font-semibold text-foreground">Показать ещё</button>}
            </section>
          </div>

          <button type="button" onClick={() => nav.push({ name: "editor" })} className="absolute bottom-24 right-4 z-10 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-xl" data-testid="post-listing"><Plus size={17} /> Разместить объявление</button>

          <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
            <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-3xl">
              <SheetHeader><SheetTitle>Фильтры и сортировка</SheetTitle></SheetHeader>
              <div className="space-y-4 py-4">
                <label className="block space-y-1 text-xs font-medium text-muted-foreground">Регион<input className="market-input" value={filters.region} onChange={(e) => set({ region: e.target.value })} placeholder="Город или область" /></label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1 text-xs font-medium text-muted-foreground">Цена от<input className="market-input" type="number" inputMode="numeric" min="0" value={filters.minPrice} onChange={(e) => set({ minPrice: e.target.value })} /></label>
                  <label className="block space-y-1 text-xs font-medium text-muted-foreground">Цена до<input className="market-input" type="number" inputMode="numeric" min="0" value={filters.maxPrice} onChange={(e) => set({ maxPrice: e.target.value })} /></label>
                </div>
                <div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">Состояние</p><div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Состояние">{([["", "Любое"], ["new", "Новое"], ["used", "Б/у"]] as const).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={filters.condition === id} onClick={() => set({ condition: id })} className={`rounded-xl py-2 text-xs font-semibold ${filters.condition === id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{label}</button>)}</div></div>
                <label className="flex items-center justify-between text-sm text-foreground">Только товары магазинов<Switch checked={filters.shopsOnly} onCheckedChange={(value) => set({ shopsOnly: value })} /></label>
                <label className="flex items-center justify-between text-sm text-foreground">С доставкой<Switch checked={filters.delivery} onCheckedChange={(value) => set({ delivery: value })} /></label>
                <div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">Сортировка</p><div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Сортировка">{SORTS.map((sort) => <button key={sort.id} type="button" role="radio" aria-checked={filters.sort === sort.id} onClick={() => set({ sort: sort.id })} className={`rounded-xl py-2 text-xs font-semibold ${filters.sort === sort.id ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{sort.label}</button>)}</div></div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => { setFilters({ ...EMPTY_FILTERS, query: filters.query, category: filters.category }); setLimit(PAGE); }} className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-secondary py-2.5 text-sm font-semibold text-foreground"><X size={15} /> Сбросить</button>
                  <button type="button" onClick={() => setFiltersOpen(false)} className="flex-1 rounded-xl bg-primary py-2.5 text-sm font-semibold text-primary-foreground">Показать</button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      )}
    </MarketNavContext.Provider>
  );
}
