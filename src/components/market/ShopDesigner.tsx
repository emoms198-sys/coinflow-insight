import { useEffect, useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { ShopTheme } from "@/lib/market/types";
import { DEFAULT_THEME, SHOP_BACKGROUNDS, SHOP_COLORS, SHOP_TEMPLATES, marketError, normalizeTheme } from "@/lib/market/catalog";
import { useInvalidateMarket, useListingsBy, useMarketNav, useMyShop } from "./api";
import { ShopStorefront } from "./ShopStorefront";
import { ViewShell } from "./shared";

const swatch = (hsl: string) => ({ background: `hsl(${hsl})` });

/** The shop design constructor: every change shows in the live preview and reaches buyers only after saving. */
export default function ShopDesigner() {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const mine = useMyShop(nav.userId);
  const shop = mine.data && !mine.data.staff ? mine.data.shop : null;
  const listings = useListingsBy("shop-design", "shop_id", shop?.id, true);
  const [theme, setTheme] = useState<ShopTheme | null>(null);
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (shop && !theme) setTheme(normalizeTheme(shop.theme)); }, [shop, theme]);
  if (!shop || !theme) return <ViewShell title="Оформление магазина" onBack={nav.pop}><p className="p-8 text-center text-sm text-muted-foreground">{mine.isLoading ? "Загрузка…" : "Оформление меняет только владелец магазина."}</p></ViewShell>;

  const set = (patch: Partial<ShopTheme>) => setTheme((prev) => normalizeTheme({ ...prev!, ...patch }));
  const dirty = JSON.stringify(theme) !== JSON.stringify(normalizeTheme(shop.theme));
  const save = async () => {
    if (busy) return;
    setBusy(true);
    const { error } = await supabase.from("shops").update({ theme } as never).eq("id", shop.id);
    setBusy(false);
    if (error) { toast.error(marketError(error.message)); return; }
    await invalidate();
    toast.success("Оформление сохранено");
  };
  const option = (active: boolean) => `rounded-xl px-2 py-2.5 text-xs font-semibold ${active ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`;
  const group = (label: string, key: "cardStyle" | "cardSize" | "categoriesLayout", options: [string, string][]) => (
    <div className="space-y-1.5"><p className="text-xs font-medium text-muted-foreground">{label}</p><div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={label}>{options.map(([value, text]) => <button key={value} type="button" role="radio" aria-checked={theme[key] === value} onClick={() => set({ [key]: value } as Partial<ShopTheme>)} className={option(theme[key] === value)}>{text}</button>)}</div></div>
  );
  const colors = (label: string, key: "primary" | "accent") => (
    <div className="space-y-1.5"><p className="text-xs font-medium text-muted-foreground">{label}</p><div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>{Object.entries(SHOP_COLORS).map(([id, color]) => <button key={id} type="button" role="radio" aria-checked={theme[key] === id} aria-label={color.label} title={color.label} onClick={() => set({ [key]: id })} className={`grid h-9 w-9 place-items-center rounded-full ring-offset-2 ring-offset-background ${theme[key] === id ? "ring-2 ring-foreground" : ""}`} style={swatch(color.hsl)}>{theme[key] === id && <Check size={15} className="text-background" />}</button>)}</div></div>
  );

  return (
    <ViewShell title="Оформление магазина" onBack={nav.pop} testId="shop-designer" actions={<button type="button" onClick={save} disabled={busy || !dirty} className="rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-40">Сохранить</button>}>
      <div className="sticky top-0 z-10 grid grid-cols-2 gap-1 bg-background px-4 pb-2" role="tablist" aria-label="Режим конструктора">
        <button type="button" role="tab" aria-selected={tab === "edit"} onClick={() => setTab("edit")} className={option(tab === "edit")}>Настройки</button>
        <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")} className={option(tab === "preview")}>Предпросмотр</button>
      </div>
      {tab === "preview" ? (
        <div className="mx-4 overflow-hidden rounded-3xl border border-border" data-testid="designer-preview">
          <p className="bg-secondary px-3 py-1.5 text-center text-[11px] text-muted-foreground">{dirty ? "Так магазин будет выглядеть после сохранения" : "Так магазин выглядит сейчас"}</p>
          <ShopStorefront shop={shop} listings={listings.data ?? []} theme={theme} />
        </div>
      ) : (
        <div className="space-y-5 px-4">
          <div className="space-y-1.5"><p className="text-xs font-medium text-muted-foreground">Готовые шаблоны</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Готовые шаблоны">
              {SHOP_TEMPLATES.map((template) => {
                const look = normalizeTheme({ ...DEFAULT_THEME, ...template.theme });
                return <button key={template.id} type="button" role="radio" aria-checked={theme.template === template.id} onClick={() => set({ ...DEFAULT_THEME, ...template.theme, template: template.id, banners: theme.banners, featured: theme.featured })} className={`overflow-hidden rounded-2xl border text-left ${theme.template === template.id ? "border-primary" : "border-border"}`}>
                  <span className="flex h-12 items-end gap-1 p-2" style={swatch(SHOP_BACKGROUNDS[look.background].bg)}><span className="h-5 w-5 rounded-full" style={swatch(SHOP_COLORS[look.primary].hsl)} /><span className="h-3 w-3 rounded-full" style={swatch(SHOP_COLORS[look.accent].hsl)} /></span>
                  <span className="block px-2 py-1.5 text-xs font-semibold text-foreground">{template.label}</span>
                </button>;
              })}
            </div>
          </div>
          <div className="space-y-1.5"><p className="text-xs font-medium text-muted-foreground">Фон магазина: тёмные и светлые темы</p>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Фон магазина">
              {Object.entries(SHOP_BACKGROUNDS).map(([id, background]) => <button key={id} type="button" role="radio" aria-checked={theme.background === id} onClick={() => set({ background: id })} className={`overflow-hidden rounded-xl border ${theme.background === id ? "border-primary" : "border-border"}`}><span className="block h-9" style={swatch(background.bg)} /><span className="block truncate px-1 py-1 text-[10px] text-foreground">{background.label}</span></button>)}
            </div>
          </div>
          {colors("Основной цвет", "primary")}
          {colors("Акцентный цвет", "accent")}
          {group("Стиль карточек товаров", "cardStyle", [["glass", "Стекло"], ["solid", "Плотные"], ["outline", "Контур"]])}
          {group("Размер карточек", "cardSize", [["large", "Крупные"], ["medium", "Средние"], ["compact", "Компактные"]])}
          {group("Расположение категорий", "categoriesLayout", [["chips", "Чипы"], ["tabs", "Вкладки"], ["grid", "Плитка"]])}

          <div className="space-y-2"><p className="text-xs font-medium text-muted-foreground">Баннеры (до 3)</p>
            {theme.banners.map((banner, index) => (
              <div key={index} className="space-y-1.5 rounded-2xl border border-border p-2.5">
                <div className="flex gap-2"><input className="market-input" maxLength={60} placeholder="Заголовок баннера" aria-label={`Баннер ${index + 1}: заголовок`} value={banner.title} onChange={(e) => set({ banners: theme.banners.map((item, i) => i === index ? { ...item, title: e.target.value } : item) })} /><button type="button" aria-label={`Удалить баннер ${index + 1}`} onClick={() => set({ banners: theme.banners.filter((_, i) => i !== index) })} className="grid w-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"><X size={15} /></button></div>
                <input className="market-input" maxLength={120} placeholder="Текст (необязательно)" aria-label={`Баннер ${index + 1}: текст`} value={banner.text} onChange={(e) => set({ banners: theme.banners.map((item, i) => i === index ? { ...item, text: e.target.value } : item) })} />
              </div>
            ))}
            {theme.banners.length < 3 && <button type="button" onClick={() => set({ banners: [...theme.banners, { title: "Новая коллекция", text: "" }] })} className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><Plus size={14} /> Добавить баннер</button>}
          </div>

          <div className="space-y-2"><p className="text-xs font-medium text-muted-foreground">Витрина рекомендуемых товаров (до 8)</p>
            {(listings.data ?? []).length === 0 && <p className="text-xs text-muted-foreground">Добавьте товары в каталог, чтобы вынести их на витрину.</p>}
            <div className="flex flex-wrap gap-2">{(listings.data ?? []).map((listing) => { const on = theme.featured.includes(listing.id); return <button key={listing.id} type="button" aria-pressed={on} onClick={() => set({ featured: on ? theme.featured.filter((id) => id !== listing.id) : [...theme.featured, listing.id] })} className={`max-w-full truncate rounded-full border px-3 py-1.5 text-xs ${on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{listing.title}</button>; })}</div>
          </div>
          <p className="text-[11px] text-muted-foreground">Обложку и логотип меняйте в «Данных магазина» в кабинете.</p>
        </div>
      )}
    </ViewShell>
  );
}
