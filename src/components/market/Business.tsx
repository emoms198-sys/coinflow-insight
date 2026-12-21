import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, BarChart3, Boxes, Eye, LayoutDashboard, MessageCircle, Package, Palette, Pencil, Plus, Settings, ShoppingBag, Store, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { ORDER_STATUSES, effectivePrice, formatPrice, lowStockListings, marketError, orderStatusLabel, sellerNextStatuses } from "@/lib/market/catalog";
import type { Listing, Order, OrderStatus, Shop, ShopSettings } from "@/lib/market/types";
import { personLabel, useInvalidateMarket, useListingsBy, useMarketNav, useMyShop, useOrders, usePeople, type PersonBrief } from "./api";
import { MarketPhoto } from "./photos";
import { Reviews } from "./Reviews";
import { ViewShell } from "./shared";

interface Analytics {
  days: number; revenue: number; cost: number; cost_known: boolean; expenses: number; refunds: number; profit: number | null; paid_orders: number; orders: number; cancelled: number;
  customers: number; repeat_customers: number; avg_check: number | null; views: number; conversion: number | null;
  daily: { date: string; revenue: number; orders: number }[]; products: { title: string; quantity: number; revenue: number; cost: number | null; profit: number | null }[]; heatmap: { dow: number; hour: number; orders: number }[];
}
type Perms = { products: boolean; orders: boolean; stock: boolean; finance: boolean; owner: boolean };
const TABS = [
  { id: "dashboard", label: "Дашборд", icon: LayoutDashboard }, { id: "products", label: "Товары", icon: ShoppingBag }, { id: "orders", label: "Заказы", icon: Package },
  { id: "stock", label: "Склад", icon: Boxes }, { id: "analytics", label: "Аналитика", icon: BarChart3 }, { id: "settings", label: "Настройки", icon: Settings },
] as const;
const settingsOf = (shop: Shop): ShopSettings => ({ notifyOrders: true, notifyReviews: true, notifyLowStock: true, lowStock: 3, ...(shop.settings ?? {}) });
const chartTip = { backgroundColor: "hsl(var(--biz-card))", border: "1px solid hsl(var(--biz-amber) / 0.3)", borderRadius: 12, fontSize: 11, color: "hsl(var(--biz-fg))" };
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

function useAnalytics(shopId: string, days: number, enabled: boolean) {
  return useQuery({
    queryKey: ["market", "analytics", shopId, days], enabled,
    queryFn: async () => { const { data, error } = await supabase.rpc("shop_analytics", { _shop_id: shopId, _days: days }); if (error) throw error; return data as unknown as Analytics; },
  });
}

function Kpi({ label, value, note, testId }: { label: string; value: string; note?: string; testId?: string }) {
  return <div className="biz-card !p-3.5" data-testid={testId}><p className="biz-muted text-[11px]">{label}</p><p className="mt-1 truncate text-xl font-extrabold tabular-nums">{value}</p>{note && <p className="biz-muted mt-0.5 text-[10px]">{note}</p>}</div>;
}

function PeriodPicker({ days, onChange }: { days: number; onChange: (days: number) => void }) {
  return <div className="flex gap-1.5" role="radiogroup" aria-label="Период">{[7, 30, 90].map((value) => <button key={value} type="button" role="radio" aria-checked={days === value} onClick={() => onChange(value)} className={`biz-tab ${days === value ? "biz-tab-on" : ""}`}>{value} дн.</button>)}</div>;
}

function SalesChart({ data }: { data: Analytics["daily"] }) {
  return (
    <div className="h-44" data-testid="biz-sales-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data.map((row) => ({ ...row, label: shortDate(row.date) }))} margin={{ left: -18, right: 4, top: 6 }}>
          <defs><linearGradient id="bizArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--biz-amber))" stopOpacity={0.55} /><stop offset="100%" stopColor="hsl(var(--biz-orange))" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--biz-fg) / 0.08)" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 9, fill: "hsl(var(--biz-muted))" }} axisLine={false} tickLine={false} minTickGap={24} />
          <YAxis tick={{ fontSize: 9, fill: "hsl(var(--biz-muted))" }} axisLine={false} tickLine={false} />
          <Tooltip contentStyle={chartTip} formatter={(value: number) => [formatPrice(value), "Выручка"]} />
          <Area type="monotone" dataKey="revenue" stroke="hsl(var(--biz-amber))" strokeWidth={2.5} fill="url(#bizArea)" animationDuration={900} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Dashboard({ shop, perms, listings, orders, go }: { shop: Shop; perms: Perms; listings: Listing[]; orders: Order[]; go: (tab: string) => void }) {
  const [days, setDays] = useState(30);
  const stats = useAnalytics(shop.id, days, perms.finance);
  const settings = settingsOf(shop);
  const low = lowStockListings(listings, settings.lowStock);
  const fresh = orders.filter((order) => order.status === "new").length;
  const data = stats.data;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><p className="biz-muted text-xs">Показатели считаются по реальным заказам</p><PeriodPicker days={days} onChange={setDays} /></div>
      {!perms.finance ? <p className="biz-card biz-muted text-xs">Финансовые показатели доступны владельцу и сотрудникам с доступом к финансам.</p>
        : stats.isLoading || !data ? <div className="grid grid-cols-2 gap-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="biz-card h-20 animate-pulse" />)}</div> : (
          <>
            <div className="grid grid-cols-2 gap-3" data-testid="biz-kpis">
              <Kpi testId="kpi-revenue" label="Выручка" value={formatPrice(data.revenue)} note="подтверждённые оплаты" />
              <Kpi testId="kpi-profit" label="Чистая прибыль" value={data.profit == null ? "—" : formatPrice(data.profit)} note={data.profit == null ? "укажите себестоимость всех проданных товаров" : "выручка − себестоимость − расходы"} />
              <Kpi testId="kpi-cost" label="Себестоимость" value={data.cost_known ? formatPrice(data.cost) : `≥ ${formatPrice(data.cost)}`} note={data.cost_known ? undefined : "есть товары без себестоимости"} />
              <Kpi testId="kpi-orders" label="Заказов" value={String(data.orders)} note={data.cancelled ? `отменено: ${data.cancelled}` : undefined} />
              <Kpi testId="kpi-avg" label="Средний чек" value={data.avg_check == null ? "—" : formatPrice(data.avg_check)} />
              <Kpi testId="kpi-customers" label="Клиентов" value={String(data.customers)} note={data.repeat_customers ? `повторных: ${data.repeat_customers}` : undefined} />
            </div>
            <div className="biz-card"><p className="mb-2 text-sm font-bold">Динамика продаж</p><SalesChart data={data.daily} /></div>
          </>
        )}
      {settings.notifyOrders && fresh > 0 && <button type="button" onClick={() => go("orders")} className="biz-card flex w-full items-center gap-3 text-left" data-testid="biz-new-orders"><Package size={20} className="biz-amber" /><span className="flex-1 text-sm font-semibold">Новых заказов: {fresh}</span><span className="biz-amber text-xs font-semibold">Открыть</span></button>}
      {settings.notifyLowStock && low.length > 0 && (
        <div className="biz-card space-y-2" data-testid="biz-low-stock"><p className="flex items-center gap-2 text-sm font-bold"><AlertTriangle size={16} className="biz-amber" /> Заканчиваются товары</p>
          {low.slice(0, 5).map((listing) => <div key={listing.id} className="flex justify-between gap-3 text-xs"><span className="truncate">{listing.title}</span><span className={listing.stock === 0 ? "biz-bad font-semibold" : "biz-amber font-semibold"}>{listing.stock} шт.</span></div>)}
          <button type="button" className="biz-btn-ghost w-full" onClick={() => go("stock")}>Перейти на склад</button>
        </div>
      )}
      {settings.notifyReviews && <div className="biz-card space-y-2"><p className="text-sm font-bold">Отзывы покупателей</p><Reviews shopId={shop.id} canReply={perms.orders} limit={5} tone="biz" /></div>}
    </div>
  );
}

function Products({ shop, perms, listings }: { shop: Shop; perms: Perms; listings: Listing[] }) {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const [filter, setFilter] = useState<"all" | "active" | "hidden" | "archived">("all");
  const shown = listings.filter((listing) => filter === "all" || (filter === "hidden" ? listing.status === "hidden" || listing.status === "blocked" : listing.status === filter));
  const setStatus = async (listing: Listing, status: string) => {
    const { error } = await supabase.from("listings").update({ status } as never).eq("id", listing.id);
    if (error) toast.error(marketError(error.message)); else invalidate();
  };
  const label: Record<string, string> = { active: "В продаже", hidden: "Скрыт", archived: "В архиве", blocked: "Заблокирован" };
  return (
    <div className="space-y-3">
      {perms.products && <button type="button" className="biz-btn w-full !py-3 !text-sm" onClick={() => nav.push({ name: "editor", shopId: shop.id })}><Plus size={16} /> Добавить товар</button>}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto" role="tablist" aria-label="Фильтр товаров">{([["all", "Все"], ["active", "В продаже"], ["hidden", "Скрытые"], ["archived", "Архив"]] as const).map(([id, text]) => <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)} className={`biz-tab ${filter === id ? "biz-tab-on" : ""}`}>{text}</button>)}</div>
      {shop.categories.length > 0 && <p className="biz-muted text-[11px]">Категории: {shop.categories.join(" · ")}</p>}
      {shown.length === 0 && <p className="biz-muted py-8 text-center text-sm">Товаров нет</p>}
      {shown.map((listing) => (
        <article key={listing.id} className="biz-row flex gap-3" data-testid="biz-product" data-title={listing.title} data-status={listing.status}>
          <MarketPhoto path={listing.photos[0]} alt={listing.title} className="h-16 w-16 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-sm font-semibold">{listing.title}</p>
            <p className="text-xs"><span className="biz-amber font-bold">{formatPrice(effectivePrice(listing))}</span>{listing.discount_price != null && <span className="biz-muted ml-1.5 line-through">{formatPrice(listing.price)}</span>}<span className="biz-muted"> · {listing.stock == null ? "без учёта" : `${listing.stock} шт.`}</span></p>
            <p className="biz-muted text-[11px]">{label[listing.status]}{listing.shop_category ? ` · ${listing.shop_category}` : ""}{listing.in_feed ? " · в ленте" : " · только в магазине"} · <Eye size={10} className="inline" /> {listing.views_count}</p>
            {perms.products && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button type="button" className="biz-btn-ghost !py-1.5" onClick={() => nav.push({ name: "editor", id: listing.id })} aria-label={`Редактировать: ${listing.title}`}><Pencil size={12} /> Изменить</button>
                {listing.status === "active" && <button type="button" className="biz-btn-ghost !py-1.5" onClick={() => setStatus(listing, "hidden")}>Скрыть</button>}
                {(listing.status === "hidden" || listing.status === "archived") && <button type="button" className="biz-btn-ghost !py-1.5" onClick={() => setStatus(listing, "active")}>Вернуть в продажу</button>}
                {listing.status !== "archived" && listing.status !== "blocked" && <button type="button" className="biz-btn-ghost !py-1.5" onClick={() => setStatus(listing, "archived")}>В архив</button>}
              </div>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function Orders({ perms, orders }: { perms: Perms; orders: Order[] }) {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const [filter, setFilter] = useState<"new" | "work" | "done">("new");
  const [busy, setBusy] = useState<string | null>(null);
  const people = usePeople(orders.map((order) => order.buyer_id));
  const groups = { new: orders.filter((o) => o.status === "new"), work: orders.filter((o) => ["confirmed", "assembling", "ready", "shipped"].includes(o.status)), done: orders.filter((o) => o.status === "completed" || o.status === "cancelled") };
  const run = async (order: Order, call: () => PromiseLike<{ error: { message: string } | null }>, done: string) => {
    if (busy) return;
    setBusy(order.id);
    const { error } = await call();
    setBusy(null);
    if (error) toast.error(marketError(error.message)); else toast.success(done);
    invalidate();
  };
  const chat = async (order: Order) => {
    if (order.conversation_id) { nav.openConversation(order.conversation_id); return; }
    const { data, error } = await supabase.rpc("create_direct_conversation", { _target_id: order.buyer_id });
    if (error || !data) toast.error("Покупатель ограничил личные сообщения"); else nav.openConversation(data as string);
  };
  return (
    <div className="space-y-3">
      <div className="flex gap-1.5" role="tablist" aria-label="Фильтр заказов">{([["new", "Новые"], ["work", "В работе"], ["done", "История"]] as const).map(([id, text]) => <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)} className={`biz-tab ${filter === id ? "biz-tab-on" : ""}`}>{text} · {groups[id].length}</button>)}</div>
      {groups[filter].length === 0 && <p className="biz-muted py-8 text-center text-sm">Заказов нет</p>}
      {groups[filter].map((order) => (
        <article key={order.id} className="biz-card space-y-2.5" data-testid="biz-order" data-status={order.status} data-number={order.number}>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0"><p className="text-sm font-bold">Заказ №{order.number}</p><p className="biz-muted truncate text-xs">{personLabel(people.data?.[order.buyer_id])} · {new Date(order.created_at).toLocaleString("ru-RU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p></div>
            <span className="biz-amber shrink-0 text-xs font-semibold" data-testid="biz-order-status">{orderStatusLabel(order.status)}</span>
          </div>
          <ul className="space-y-1">{(order.order_items ?? []).map((item) => <li key={item.id} className="flex justify-between gap-3 text-xs"><span className="min-w-0 truncate">{item.title}{[item.size, item.color].filter(Boolean).length ? ` (${[item.size, item.color].filter(Boolean).join(", ")})` : ""}</span><span className="biz-muted shrink-0">{item.quantity} × {formatPrice(item.price)}</span></li>)}</ul>
          {order.comment && <p className="biz-row !p-2 text-xs">{order.comment}</p>}
          <div className="flex items-center justify-between"><span className="text-lg font-extrabold">{formatPrice(order.total)}</span>
            {order.status !== "cancelled" ? <label className="flex items-center gap-2 text-xs">Оплата получена<Switch checked={order.payment_received} disabled={!perms.orders || busy === order.id} aria-label={`Оплата получена: заказ ${order.number}`} onCheckedChange={(value) => run(order, () => supabase.rpc("set_order_payment", { _order_id: order.id, _received: value }), value ? "Оплата учтена в выручке" : "Отметка об оплате снята")} /></label>
              : <span className="biz-muted text-xs">{order.refunded ? "Оплата была получена — оформите возврат покупателю" : "Отменён"}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {perms.orders && sellerNextStatuses(order.status).map((status: OrderStatus) => <button key={status} type="button" disabled={busy === order.id} className={status === "cancelled" ? "biz-btn-ghost" : "biz-btn"} onClick={() => run(order, () => supabase.rpc("update_order_status", { _order_id: order.id, _status: status }), `Статус: ${orderStatusLabel(status)}`)}>{status === "cancelled" ? "Отменить" : ORDER_STATUSES.find((item) => item.id === status)!.label}</button>)}
            <button type="button" className="biz-btn-ghost" onClick={() => chat(order)}><MessageCircle size={13} /> Связаться</button>
          </div>
        </article>
      ))}
    </div>
  );
}

function Stock({ shop, perms, listings }: { shop: Shop; perms: Perms; listings: Listing[] }) {
  const invalidate = useInvalidateMarket();
  const [openId, setOpenId] = useState<string | null>(null);
  const [kind, setKind] = useState<"receipt" | "writeoff" | "adjust">("receipt");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const threshold = settingsOf(shop).lowStock;
  const costs = useQuery({ queryKey: ["market", "costs", shop.id], enabled: perms.products, queryFn: async () => { const { data } = await supabase.from("listing_private").select("listing_id,cost_price").in("listing_id", listings.map((l) => l.id)); return Object.fromEntries((data ?? []).map((row) => [row.listing_id, row.cost_price])) as Record<string, number | null>; } });
  const journal = useQuery({ queryKey: ["market", "stock", shop.id], enabled: perms.stock, queryFn: async () => { const { data, error } = await supabase.from("stock_movements").select("*").eq("shop_id", shop.id).order("created_at", { ascending: false }).order("id").limit(60); if (error) throw error; return data; } });
  const active = listings.filter((listing) => listing.status !== "archived");
  const submit = async (listing: Listing) => {
    const value = Math.round(Number(quantity));
    if (!(value >= 0) || quantity === "" || (kind !== "adjust" && value === 0)) { toast.error("Укажите количество"); return; }
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.rpc("adjust_stock", { _listing_id: listing.id, _kind: kind, _quantity: value, _unit_cost: unitCost === "" ? null : Number(unitCost), _note: note });
    if (!error && kind === "receipt" && unitCost !== "" && perms.products) await supabase.from("listing_private").upsert({ listing_id: listing.id, cost_price: Number(unitCost) } as never);
    setBusy(false);
    if (error) { toast.error(marketError(error.message)); return; }
    toast.success("Остаток обновлён"); setOpenId(null); setQuantity(""); setUnitCost(""); setNote(""); invalidate();
  };
  const kinds: Record<string, string> = { receipt: "Поступление", writeoff: "Списание", sale: "Продажа", return: "Возврат", adjust: "Корректировка" };
  if (!perms.stock) return <p className="biz-card biz-muted text-xs">Склад доступен владельцу и сотрудникам с доступом к складу.</p>;
  return (
    <div className="space-y-3">
      {active.length === 0 && <p className="biz-muted py-8 text-center text-sm">Добавьте товары, чтобы вести остатки</p>}
      {active.map((listing) => {
        const low = listing.stock != null && listing.stock <= threshold;
        return (
          <article key={listing.id} className="biz-row space-y-2" data-testid="biz-stock-row" data-title={listing.title}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0"><p className="truncate text-sm font-semibold">{listing.title}</p><p className="biz-muted text-[11px]">Закупочная: {costs.data?.[listing.id] != null ? formatPrice(costs.data[listing.id]!) : "не указана"}</p></div>
              <div className="shrink-0 text-right"><p className={`text-lg font-extrabold ${low ? (listing.stock === 0 ? "biz-bad" : "biz-amber") : ""}`} data-testid="biz-stock-value">{listing.stock ?? "—"}</p>{low && <p className="biz-amber text-[10px]">заканчивается</p>}</div>
            </div>
            <button type="button" className="biz-btn-ghost w-full" onClick={() => { setOpenId(openId === listing.id ? null : listing.id); setKind("receipt"); setQuantity(""); }}>{openId === listing.id ? "Закрыть" : "Изменить остаток"}</button>
            {openId === listing.id && (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); submit(listing); }}>
                <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Операция">{([["receipt", "Поступление"], ["writeoff", "Списание"], ["adjust", "Задать остаток"]] as const).map(([id, text]) => <button key={id} type="button" role="radio" aria-checked={kind === id} onClick={() => setKind(id)} className={`biz-tab !px-1 ${kind === id ? "biz-tab-on" : ""}`}>{text}</button>)}</div>
                <div className="grid grid-cols-2 gap-2">
                  <input className="biz-input" type="number" inputMode="numeric" min="0" placeholder={kind === "adjust" ? "Новый остаток" : "Количество"} aria-label="Количество" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                  {kind === "receipt" ? <input className="biz-input" type="number" inputMode="numeric" min="0" placeholder="Закупочная цена" aria-label="Закупочная цена" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} /> : <input className="biz-input" maxLength={300} placeholder="Причина" aria-label="Причина" value={note} onChange={(e) => setNote(e.target.value)} />}
                </div>
                <button type="submit" disabled={busy} className="biz-btn w-full">Провести</button>
              </form>
            )}
          </article>
        );
      })}
      <div className="biz-card space-y-2"><p className="text-sm font-bold">Журнал движения</p>
        {(journal.data ?? []).length === 0 && <p className="biz-muted text-xs">Движений пока нет</p>}
        <ul className="space-y-1.5" data-testid="biz-stock-journal">{(journal.data ?? []).map((row) => <li key={row.id} className="flex justify-between gap-3 text-xs"><span className="min-w-0 truncate"><span className="biz-muted">{shortDate(row.created_at)} · {kinds[row.kind]}</span> {row.listing_title}{row.note ? ` — ${row.note}` : ""}</span><span className={`shrink-0 font-semibold ${row.quantity < 0 ? "biz-bad" : "biz-good"}`}>{row.quantity > 0 ? "+" : ""}{row.quantity}</span></li>)}</ul>
      </div>
    </div>
  );
}

function AnalyticsTab({ shop, perms }: { shop: Shop; perms: Perms }) {
  const [days, setDays] = useState(30);
  const stats = useAnalytics(shop.id, days, perms.finance);
  const invalidate = useInvalidateMarket();
  const expenses = useQuery({ queryKey: ["market", "expenses", shop.id], enabled: perms.finance, queryFn: async () => { const { data, error } = await supabase.from("shop_expenses").select("*").eq("shop_id", shop.id).order("spent_on", { ascending: false }).order("id").limit(100); if (error) throw error; return data; } });
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  if (!perms.finance) return <p className="biz-card biz-muted text-xs">Аналитика доступна владельцу и сотрудникам с доступом к финансам.</p>;
  const data = stats.data;
  const heat = new Map((data?.heatmap ?? []).map((cell) => [`${cell.dow}-${cell.hour}`, cell.orders]));
  const maxHeat = Math.max(1, ...(data?.heatmap ?? []).map((cell) => cell.orders));
  const addExpense = async () => {
    if (!title.trim() || !(Number(amount) > 0)) { toast.error("Укажите название и сумму расхода"); return; }
    const { error } = await supabase.from("shop_expenses").insert({ shop_id: shop.id, title: title.trim(), amount: Math.round(Number(amount)) } as never);
    if (error) { toast.error(marketError(error.message)); return; }
    setTitle(""); setAmount(""); invalidate();
  };
  return (
    <div className="space-y-4">
      <div className="flex justify-end"><PeriodPicker days={days} onChange={setDays} /></div>
      {!data ? <div className="biz-card h-44 animate-pulse" /> : <>
        <div className="biz-card"><p className="mb-2 text-sm font-bold">Выручка по дням</p><SalesChart data={data.daily} /></div>
        <div className="biz-card"><p className="mb-2 text-sm font-bold">Заказы по дням</p>
          <div className="h-32"><ResponsiveContainer width="100%" height="100%"><BarChart data={data.daily.map((row) => ({ ...row, label: shortDate(row.date) }))} margin={{ left: -24, right: 4, top: 6 }}><XAxis dataKey="label" tick={{ fontSize: 9, fill: "hsl(var(--biz-muted))" }} axisLine={false} tickLine={false} minTickGap={24} /><YAxis allowDecimals={false} tick={{ fontSize: 9, fill: "hsl(var(--biz-muted))" }} axisLine={false} tickLine={false} /><Tooltip contentStyle={chartTip} cursor={{ fill: "hsl(var(--biz-fg) / 0.05)" }} formatter={(value: number) => [value, "Заказов"]} /><Bar dataKey="orders" fill="hsl(var(--biz-orange))" radius={[4, 4, 0, 0]} animationDuration={900} /></BarChart></ResponsiveContainer></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Kpi testId="kpi-views" label="Просмотры объявлений" value={String(data.views)} />
          <Kpi testId="kpi-conversion" label="Конверсия в заказы" value={data.conversion == null ? "—" : `${data.conversion}%`} note={data.conversion == null ? "пока нет просмотров" : "заказы ÷ просмотры"} />
          <Kpi label="Повторные покупки" value={String(data.repeat_customers)} note="клиентов с 2+ заказами" />
          <Kpi label="Возвраты" value={formatPrice(data.refunds)} note="отменены после оплаты" />
        </div>
        <div className="biz-card space-y-2" data-testid="biz-top-products"><p className="text-sm font-bold">Популярные товары и прибыльность</p>
          {data.products.length === 0 && <p className="biz-muted text-xs">Продаж за период нет</p>}
          {data.products.map((row) => <div key={row.title} className="biz-row !p-2.5"><div className="flex justify-between gap-3 text-xs"><span className="min-w-0 truncate font-semibold">{row.title}</span><span className="biz-amber shrink-0 font-bold">{row.quantity} шт.</span></div><p className="biz-muted mt-0.5 text-[11px]">Продано на {formatPrice(row.revenue)} · {row.profit == null ? "прибыль: нет себестоимости" : `прибыль ${formatPrice(row.profit)}`}</p></div>)}
        </div>
        <div className="biz-card space-y-2" data-testid="biz-heatmap"><p className="text-sm font-bold">Активность покупателей</p><p className="biz-muted text-[11px]">Заказы по дням недели и часам</p>
          <div className="space-y-[3px]">{["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((day, index) => <div key={day} className="flex items-center gap-1.5"><span className="biz-muted w-5 text-[9px]">{day}</span><div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }}>{Array.from({ length: 24 }).map((_, hour) => { const n = heat.get(`${index + 1}-${hour}`) ?? 0; return <span key={hour} className="biz-heat" title={`${day} ${hour}:00 — заказов: ${n}`} style={{ "--heat": n / maxHeat } as never} />; })}</div></div>)}</div>
          <div className="biz-muted flex justify-between pl-6 text-[9px]"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span><span>23:00</span></div>
        </div>
      </>}
      <div className="biz-card space-y-2" data-testid="biz-expenses"><p className="text-sm font-bold">Расходы бизнеса</p><p className="biz-muted text-[11px]">Учитываются только здесь и не попадают в личный бюджет CUBE.</p>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); addExpense(); }}><input className="biz-input" maxLength={120} placeholder="Аренда, упаковка…" aria-label="Название расхода" value={title} onChange={(e) => setTitle(e.target.value)} /><input className="biz-input !w-24" type="number" inputMode="numeric" min="1" placeholder="₽" aria-label="Сумма расхода" value={amount} onChange={(e) => setAmount(e.target.value)} /><button type="submit" className="biz-btn shrink-0" aria-label="Добавить расход"><Plus size={15} /></button></form>
        {(expenses.data ?? []).map((row) => <div key={row.id} className="flex items-center justify-between gap-2 text-xs"><span className="min-w-0 truncate"><span className="biz-muted">{shortDate(row.spent_on)}</span> {row.title}</span><span className="flex shrink-0 items-center gap-2 font-semibold">{formatPrice(row.amount)}<button type="button" aria-label={`Удалить расход: ${row.title}`} className="biz-muted" onClick={async () => { await supabase.from("shop_expenses").delete().eq("id", row.id); invalidate(); }}><Trash2 size={13} /></button></span></div>)}
      </div>
    </div>
  );
}

function SettingsTab({ shop, perms }: { shop: Shop; perms: Perms }) {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const settings = settingsOf(shop);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<PersonBrief[]>([]);
  const staff = useQuery({ queryKey: ["market", "staff", shop.id], enabled: perms.owner, queryFn: async () => { const { data, error } = await supabase.from("shop_staff").select("*").eq("shop_id", shop.id).order("created_at"); if (error) throw error; return data; } });
  const people = usePeople((staff.data ?? []).map((row) => row.user_id));
  const communities = useQuery({ queryKey: ["market", "own-communities", nav.userId], enabled: perms.owner, queryFn: async () => { const { data } = await supabase.from("conversations").select("id,title").eq("type", "community").eq("created_by", nav.userId).order("created_at"); return data ?? []; } });
  useEffect(() => {
    const text = query.trim().replace(/^@/, "");
    if (text.length < 2) { setFound([]); return; }
    const timer = window.setTimeout(async () => { const { data } = await supabase.rpc("search_cube_users", { _query: text, _limit: 8 }); setFound(((data ?? []) as PersonBrief[]).filter((person) => person.id !== nav.userId)); }, 300);
    return () => window.clearTimeout(timer);
  }, [query, nav.userId]);
  const saveShop = async (patch: Record<string, unknown>, done: string) => {
    const { error } = await supabase.from("shops").update(patch as never).eq("id", shop.id);
    if (error) toast.error(marketError(error.message)); else { toast.success(done); invalidate(); }
  };
  const saveStaff = async (userId: string, patch: Record<string, unknown>) => {
    const { error } = await supabase.from("shop_staff").upsert({ shop_id: shop.id, user_id: userId, ...patch } as never);
    if (error) toast.error(marketError(error.message)); else invalidate("staff");
  };
  const flags: [string, string][] = [["can_products", "Товары"], ["can_orders", "Заказы"], ["can_stock", "Склад"], ["can_finance", "Финансы"]];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2">
        <button type="button" className="biz-btn-ghost !justify-start !py-3" onClick={() => nav.push({ name: "shop", id: shop.id })}><Store size={15} /> Открыть витрину магазина</button>
        {perms.owner && <button type="button" className="biz-btn-ghost !justify-start !py-3" onClick={() => nav.push({ name: "designer" })}><Palette size={15} /> Оформление магазина</button>}
        {perms.owner && <button type="button" className="biz-btn-ghost !justify-start !py-3" onClick={() => nav.push({ name: "shopSetup" })}><Pencil size={15} /> Данные магазина</button>}
      </div>
      {!perms.owner ? <p className="biz-card biz-muted text-xs">Сотрудников, сообщество и уведомления настраивает владелец магазина.</p> : <>
        <div className="biz-card space-y-2" data-testid="biz-community"><p className="text-sm font-bold">Сообщество магазина</p><p className="biz-muted text-[11px]">В связанном сообществе вы и редакторы сможете публиковать карточки товаров.</p>
          {(communities.data ?? []).length === 0 && <p className="biz-muted text-xs">У вас пока нет собственного сообщества — создайте его во вкладке «Сообщества».</p>}
          {(communities.data ?? []).map((community) => <button key={community.id} type="button" aria-pressed={shop.community_id === community.id} onClick={() => saveShop({ community_id: shop.community_id === community.id ? null : community.id }, shop.community_id === community.id ? "Сообщество отвязано" : "Сообщество связано с магазином")} className={`biz-row flex w-full items-center justify-between text-left text-sm ${shop.community_id === community.id ? "biz-amber" : ""}`}><span className="truncate">{community.title}</span><span className="text-xs font-semibold">{shop.community_id === community.id ? "Связано" : "Связать"}</span></button>)}
        </div>
        <div className="biz-card space-y-3" data-testid="biz-staff"><p className="text-sm font-bold">Сотрудники и полномочия</p>
          {(staff.data ?? []).map((row) => (
            <div key={row.user_id} className="biz-row space-y-2" data-testid="biz-staff-row">
              <div className="flex items-center justify-between gap-2"><p className="min-w-0 truncate text-sm font-semibold">{personLabel(people.data?.[row.user_id])}</p>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button type="button" className="biz-tab !px-2.5 !py-1 biz-tab-on" onClick={() => saveStaff(row.user_id, { role: row.role === "manager" ? "operator" : "manager" })} aria-label="Сменить роль">{row.role === "manager" ? "Менеджер" : "Оператор"}</button>
                  <button type="button" aria-label={`Убрать сотрудника: ${personLabel(people.data?.[row.user_id])}`} className="biz-muted" onClick={async () => { await supabase.from("shop_staff").delete().eq("shop_id", shop.id).eq("user_id", row.user_id); invalidate("staff"); }}><Trash2 size={14} /></button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">{flags.map(([key, text]) => <label key={key} className="flex items-center justify-between text-xs">{text}<Switch checked={!!(row as Record<string, unknown>)[key]} aria-label={`${text}: ${personLabel(people.data?.[row.user_id])}`} onCheckedChange={(value) => saveStaff(row.user_id, { [key]: value })} /></label>)}</div>
            </div>
          ))}
          <div className="relative"><UserPlus size={14} className="biz-muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" /><input className="biz-input pl-9" placeholder="Добавить по имени или @username" aria-label="Поиск сотрудника" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
          {found.map((person) => <button key={person.id} type="button" className="biz-row flex w-full items-center justify-between text-left text-sm" onClick={() => { saveStaff(person.id, { role: "operator", can_orders: true }); setQuery(""); }}><span className="truncate">{personLabel(person)}</span><span className="biz-amber text-xs font-semibold">Добавить</span></button>)}
        </div>
        <div className="biz-card space-y-3" data-testid="biz-notifications"><p className="text-sm font-bold">Уведомления в кабинете</p>
          {([["notifyOrders", "Новые заказы"], ["notifyReviews", "Отзывы покупателей"], ["notifyLowStock", "Заканчивающиеся товары"]] as const).map(([key, text]) => <label key={key} className="flex items-center justify-between text-sm">{text}<Switch checked={settings[key]} aria-label={text} onCheckedChange={(value) => saveShop({ settings: { ...settings, [key]: value } }, "Настройки сохранены")} /></label>)}
          <label className="flex items-center justify-between gap-3 text-sm">Считать, что товар заканчивается, при остатке<input className="biz-input !w-20" type="number" min="0" max="999" aria-label="Порог остатка" defaultValue={settings.lowStock} onBlur={(e) => { const value = Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 0))); if (value !== settings.lowStock) saveShop({ settings: { ...settings, lowStock: value } }, "Настройки сохранены"); }} /></label>
          <p className="biz-muted text-[11px]">Каждый новый заказ также приходит сообщением в личный чат с покупателем.</p>
        </div>
      </>}
    </div>
  );
}

/** CUBE Business: the seller's cabinet. Everything here is the shop's own data, kept apart from personal finances. */
export default function Business({ initialTab }: { initialTab?: string }) {
  const nav = useMarketNav();
  const mine = useMyShop(nav.userId);
  const invalidate = useInvalidateMarket();
  const [tab, setTab] = useState(initialTab ?? "dashboard");
  const shop = mine.data?.shop;
  const perms: Perms = useMemo(() => {
    const staff = mine.data?.staff;
    return staff ? { products: !!staff.can_products, orders: !!staff.can_orders, stock: !!staff.can_stock, finance: !!staff.can_finance, owner: false } : { products: true, orders: true, stock: true, finance: true, owner: true };
  }, [mine.data?.staff]);
  const listings = useListingsBy("shop-all", "shop_id", shop?.id, false);
  const orders = useOrders({ shopId: perms.orders ? shop?.id : undefined });

  useEffect(() => {
    if (!shop) return;
    const channel = supabase.channel("market_orders_shop_" + shop.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `shop_id=eq.${shop.id}` }, (payload) => { invalidate(); if (payload.eventType === "INSERT" && settingsOf(shop).notifyOrders) toast.success("Поступил новый заказ"); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shop?.id]);

  if (mine.isLoading) return <ViewShell title="CUBE Business" onBack={nav.pop} className="biz-surface"><div className="biz-card m-4 h-32 animate-pulse" /></ViewShell>;
  if (!shop) return <ViewShell title="CUBE Business" onBack={nav.pop} className="biz-surface"><div className="space-y-3 p-6 text-center"><p className="biz-muted text-sm">Кабинет появится после создания магазина.</p><button type="button" className="biz-btn" onClick={() => { nav.pop(); nav.push({ name: "shopSetup" }); }}>Создать магазин</button></div></ViewShell>;

  const rows = listings.data ?? [];
  const list = orders.data ?? [];
  return (
    <ViewShell title="CUBE Business" onBack={nav.pop} className="biz-surface" testId="business">
      <div className="px-4">
        <div className="flex items-center gap-3 pb-3"><MarketPhoto path={shop.logo_path} alt={shop.name} className="h-11 w-11 rounded-2xl" /><div className="min-w-0"><p className="truncate text-base font-extrabold">{shop.name}</p><p className="biz-muted truncate text-xs">@{shop.username}{perms.owner ? "" : " · вы сотрудник"}</p></div></div>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-3" role="tablist" aria-label="Разделы кабинета">{TABS.map((item) => <button key={item.id} type="button" role="tab" aria-selected={tab === item.id} onClick={() => setTab(item.id)} className={`biz-tab inline-flex items-center gap-1.5 ${tab === item.id ? "biz-tab-on" : ""}`}><item.icon size={13} />{item.label}</button>)}</div>
        {tab === "dashboard" && <Dashboard shop={shop} perms={perms} listings={rows} orders={list} go={setTab} />}
        {tab === "products" && <Products shop={shop} perms={perms} listings={rows} />}
        {tab === "orders" && (perms.orders ? <Orders perms={perms} orders={list} /> : <p className="biz-card biz-muted text-xs">Заказы доступны владельцу и сотрудникам с доступом к заказам.</p>)}
        {tab === "stock" && <Stock shop={shop} perms={perms} listings={rows} />}
        {tab === "analytics" && <AnalyticsTab shop={shop} perms={perms} />}
        {tab === "settings" && <SettingsTab shop={shop} perms={perms} />}
      </div>
    </ViewShell>
  );
}
