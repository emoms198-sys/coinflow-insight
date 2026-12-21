export interface ShopTheme {
  template: string;
  mode: "dark" | "light";
  background: string;
  primary: string;
  accent: string;
  cardStyle: "glass" | "solid" | "outline";
  cardSize: "large" | "medium" | "compact";
  categoriesLayout: "chips" | "tabs" | "grid";
  banners: { title: string; text: string }[];
  featured: string[];
}

export interface ShopSettings { notifyOrders: boolean; notifyReviews: boolean; notifyLowStock: boolean; lowStock: number }

export interface Shop {
  id: string; owner_id: string; name: string; username: string; description: string;
  logo_path: string | null; cover_path: string | null; categories: string[];
  contacts: string; working_hours: string; delivery_terms: string; payment_terms: string;
  theme: Partial<ShopTheme>; settings: Partial<ShopSettings>; community_id: string | null;
  rating_avg: number; rating_count: number; is_blocked: boolean; created_at: string;
}

export type ShopBrief = Pick<Shop, "id" | "name" | "username" | "logo_path" | "rating_avg" | "rating_count" | "owner_id">;

export interface Listing {
  id: string; seller_id: string; shop_id: string | null; title: string; description: string;
  category: string; shop_category: string; price: number; discount_price: number | null;
  condition: "new" | "used"; attributes: { name: string; value: string }[]; sizes: string[]; colors: string[];
  stock: number | null; delivery: string; region: string; photos: string[];
  status: "active" | "hidden" | "archived" | "blocked"; in_feed: boolean; views_count: number;
  created_at: string; shops?: ShopBrief | null;
}

export interface CartItem { id: string; listing_id: string; quantity: number; size: string; color: string; listings: Listing | null }

export type OrderStatus = "new" | "confirmed" | "assembling" | "ready" | "shipped" | "completed" | "cancelled";

export interface OrderItem { id: string; listing_id: string | null; title: string; photo: string | null; price: number; quantity: number; size: string; color: string }

export interface Order {
  id: string; number: number; buyer_id: string; shop_id: string; status: OrderStatus; total: number; comment: string;
  conversation_id: string | null; payment_received: boolean; refunded: boolean; created_at: string;
  order_items?: OrderItem[]; shops?: ShopBrief | null; reviews?: { id: string }[] | { id: string } | null;
}

export interface Review {
  id: string; order_id: string; shop_id: string; buyer_id: string; rating: number; quality: number; service: number;
  body: string; photos: string[]; reply: string | null; replied_at: string | null; status: string; created_at: string;
}

export interface FeedFilters {
  query: string; category: string; region: string; condition: "" | "new" | "used";
  minPrice: string; maxPrice: string; shopsOnly: boolean; delivery: boolean; sort: "new" | "cheap" | "expensive" | "popular";
}
