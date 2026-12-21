import { createContext, useContext } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { CartItem, FeedFilters, Listing, Order, Review, Shop } from "@/lib/market/types";

export const LISTING_SELECT = "*, shops(id,name,username,logo_path,rating_avg,rating_count,owner_id)";
const clean = (text: string) => text.replace(/[%,()*\\]/g, " ").trim();

export type MarketView =
  | { name: "listing"; id: string } | { name: "editor"; id?: string; shopId?: string } | { name: "shop"; id: string }
  | { name: "shopSetup" } | { name: "designer" } | { name: "cart" } | { name: "orders" } | { name: "business"; tab?: string } | { name: "moderation" };

export interface MarketNav { userId: string; push: (view: MarketView) => void; pop: () => void; openConversation: (id: string) => void; openCommunity: (id: string) => void }
export const MarketNavContext = createContext<MarketNav | null>(null);
export function useMarketNav(): MarketNav {
  const nav = useContext(MarketNavContext);
  if (!nav) throw new Error("useMarketNav must be used inside the market");
  return nav;
}

export function useFeed(filters: FeedFilters, limit: number) {
  return useQuery({
    queryKey: ["market", "feed", filters, limit],
    queryFn: async () => {
      let q = supabase.from("listings").select(LISTING_SELECT).eq("status", "active").eq("in_feed", true);
      const text = clean(filters.query);
      if (text) q = q.or(`title.ilike.%${text}%,description.ilike.%${text}%`);
      if (filters.category) q = q.eq("category", filters.category);
      if (clean(filters.region)) q = q.ilike("region", `%${clean(filters.region)}%`);
      if (filters.condition) q = q.eq("condition", filters.condition);
      if (filters.minPrice !== "" && Number(filters.minPrice) >= 0) q = q.gte("price", Number(filters.minPrice));
      if (filters.maxPrice !== "" && Number(filters.maxPrice) >= 0) q = q.lte("price", Number(filters.maxPrice));
      if (filters.shopsOnly) q = q.not("shop_id", "is", null);
      if (filters.delivery) q = q.neq("delivery", "");
      q = filters.sort === "cheap" ? q.order("price", { ascending: true }) : filters.sort === "expensive" ? q.order("price", { ascending: false }) : filters.sort === "popular" ? q.order("views_count", { ascending: false }) : q.order("created_at", { ascending: false });
      const { data, error } = await q.order("id").limit(limit + 1);
      if (error) throw error;
      const rows = (data ?? []) as unknown as Listing[];
      return { rows: rows.slice(0, limit), more: rows.length > limit };
    },
  });
}

export function useListingsBy(key: string, column: "seller_id" | "shop_id", value: string | null | undefined, onlyActive: boolean) {
  return useQuery({
    queryKey: ["market", "listings", key, value, onlyActive],
    enabled: !!value,
    queryFn: async () => {
      let q = supabase.from("listings").select(LISTING_SELECT).eq(column, value!);
      if (onlyActive) q = q.eq("status", "active");
      const { data, error } = await q.order("created_at", { ascending: false }).order("id").limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as Listing[];
    },
  });
}

export function useListing(id: string) {
  return useQuery({
    queryKey: ["market", "listing", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("listings").select(LISTING_SELECT).eq("id", id).maybeSingle();
      if (error) throw error;
      return data as unknown as Listing | null;
    },
  });
}

export function useFavorites() {
  const client = useQueryClient();
  const query = useQuery({
    queryKey: ["market", "favorites"],
    queryFn: async () => {
      const { data, error } = await supabase.from("listing_favorites").select("listing_id, listings(" + LISTING_SELECT + ")").order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      return (data ?? []) as unknown as { listing_id: string; listings: Listing | null }[];
    },
  });
  const ids = new Set((query.data ?? []).map((row) => row.listing_id));
  const toggle = useMutation({
    mutationFn: async (listingId: string) => {
      const { error } = ids.has(listingId)
        ? await supabase.from("listing_favorites").delete().eq("listing_id", listingId)
        : await supabase.from("listing_favorites").insert({ listing_id: listingId });
      if (error) throw error;
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["market", "favorites"] }),
  });
  return { ids, rows: query.data ?? [], toggle: (id: string) => toggle.mutate(id) };
}

/** The shop the user owns, or the one they work in as staff. */
export function useMyShop(userId: string) {
  return useQuery({
    queryKey: ["market", "my-shop", userId],
    enabled: !!userId,
    queryFn: async () => {
      const own = await supabase.from("shops").select("*").eq("owner_id", userId).maybeSingle();
      if (own.error) throw own.error;
      if (own.data) return { shop: own.data as unknown as Shop, staff: null as null | Record<string, boolean> };
      const staff = await supabase.from("shop_staff").select("can_products,can_orders,can_stock,can_finance, shops(*)").eq("user_id", userId).limit(1).maybeSingle();
      if (staff.error) throw staff.error;
      if (!staff.data?.shops) return null;
      const { shops, ...flags } = staff.data as unknown as { shops: Shop } & Record<string, boolean>;
      return { shop: shops, staff: flags };
    },
  });
}

export function useShop(id: string | null | undefined) {
  return useQuery({
    queryKey: ["market", "shop", id],
    enabled: !!id,
    queryFn: async () => {
      const { data, error } = await supabase.from("shops").select("*").eq("id", id!).maybeSingle();
      if (error) throw error;
      return data as unknown as Shop | null;
    },
  });
}

export function useCart() {
  return useQuery({
    queryKey: ["market", "cart"],
    queryFn: async () => {
      const { data, error } = await supabase.from("cart_items").select("id,listing_id,quantity,size,color, listings(" + LISTING_SELECT + ")").order("created_at").order("id").limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as CartItem[];
    },
  });
}

const ORDER_SELECT = "*, order_items(*), shops(id,name,username,logo_path,rating_avg,rating_count,owner_id), reviews(id)";
export function useOrders(scope: { buyerId?: string; shopId?: string }) {
  return useQuery({
    queryKey: ["market", "orders", scope],
    enabled: !!(scope.buyerId || scope.shopId),
    queryFn: async () => {
      let q = supabase.from("orders").select(ORDER_SELECT);
      q = scope.shopId ? q.eq("shop_id", scope.shopId) : q.eq("buyer_id", scope.buyerId!);
      const { data, error } = await q.order("created_at", { ascending: false }).order("id").limit(300);
      if (error) throw error;
      return (data ?? []) as unknown as Order[];
    },
  });
}

export function useReviews(shopId: string | null | undefined) {
  return useQuery({
    queryKey: ["market", "reviews", shopId],
    enabled: !!shopId,
    queryFn: async () => {
      const { data, error } = await supabase.from("reviews").select("*").eq("shop_id", shopId!).eq("status", "published").order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as Review[];
    },
  });
}

export interface PersonBrief { id: string; username: string | null; full_name: string | null; avatar_url: string | null }
export function usePeople(ids: string[]) {
  const key = [...new Set(ids)].sort();
  return useQuery({
    queryKey: ["market", "people", key],
    enabled: key.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_cube_profiles", { _ids: key });
      if (error) throw error;
      return Object.fromEntries(((data ?? []) as PersonBrief[]).map((person) => [person.id, person])) as Record<string, PersonBrief>;
    },
  });
}
export const personLabel = (person: PersonBrief | undefined) => person?.full_name?.trim() || (person?.username ? `@${person.username}` : "Пользователь CUBE");

export function useInvalidateMarket() {
  const client = useQueryClient();
  return (...parts: string[]) => client.invalidateQueries({ queryKey: ["market", ...parts] });
}

/** Opens (or reuses) the direct chat with a seller and sends the product as a card. */
export async function writeToSeller(userId: string, listing: Listing): Promise<string> {
  const { data: conversationId, error } = await supabase.rpc("create_direct_conversation", { _target_id: listing.seller_id });
  if (error || !conversationId) throw error ?? new Error("chat");
  const { data: message, error: sendError } = await supabase.from("messages").insert({
    client_id: crypto.randomUUID(), conversation_id: conversationId, sender_id: userId, content: `Здравствуйте! Меня интересует «${listing.title}».`, message_type: "listing",
  } as never).select("id").single();
  if (sendError || !message) throw sendError ?? new Error("message");
  await supabase.from("message_listings").insert({ message_id: message.id, listing_id: listing.id } as never);
  return conversationId as string;
}
