import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { isValidShopUsername, marketError } from "@/lib/market/catalog";
import { useInvalidateMarket, useMarketNav, useMyShop } from "./api";
import { MarketPhoto, removeMarketPhotos, uploadMarketPhoto } from "./photos";
import { Field, ViewShell } from "./shared";

/** Free shop creation, and later the same form to edit the shop's details. */
export default function ShopSetup() {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const mine = useMyShop(nav.userId);
  const shop = mine.data?.staff ? null : mine.data?.shop ?? null;
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState({ name: "", username: "", description: "", categories: "", contacts: "", working_hours: "", delivery_terms: "", payment_terms: "" });
  const [logo, setLogo] = useState<string | null>(null);
  const [cover, setCover] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (loaded || mine.isLoading) return;
    if (shop) {
      setForm({ name: shop.name, username: shop.username, description: shop.description, categories: shop.categories.join(", "), contacts: shop.contacts, working_hours: shop.working_hours, delivery_terms: shop.delivery_terms, payment_terms: shop.payment_terms });
      setLogo(shop.logo_path); setCover(shop.cover_path);
    }
    setLoaded(true);
  }, [shop, mine.isLoading, loaded]);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const upload = async (file: File | undefined, apply: (path: string) => void) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) { toast.error("Нужно изображение до 10 МБ"); return; }
    try { apply(await uploadMarketPhoto(nav.userId, file)); } catch { toast.error("Не удалось загрузить изображение"); }
  };

  const save = async () => {
    const username = form.username.trim().toLowerCase().replace(/^@/, "");
    if (form.name.trim().length < 2) { toast.error("Укажите название магазина"); return; }
    if (!isValidShopUsername(username)) { toast.error("Username: 3–30 символов, латиница, цифры и «_»"); return; }
    if (busy) return;
    setBusy(true);
    const payload = { name: form.name.trim(), username, description: form.description.trim(), categories: [...new Set(form.categories.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 30), contacts: form.contacts.trim(), working_hours: form.working_hours.trim(), delivery_terms: form.delivery_terms.trim(), payment_terms: form.payment_terms.trim(), logo_path: logo, cover_path: cover };
    const result = shop
      ? await supabase.from("shops").update(payload as never).eq("id", shop.id).select("id").single()
      : await supabase.from("shops").insert({ ...payload, owner_id: nav.userId } as never).select("id").single();
    setBusy(false);
    if (result.error || !result.data) { toast.error(marketError(result.error?.message)); return; }
    if (shop) removeMarketPhotos([shop.logo_path, shop.cover_path].filter((path): path is string => !!path && path !== logo && path !== cover));
    await invalidate();
    toast.success(shop ? "Данные магазина сохранены" : "Магазин создан");
    nav.pop();
    if (!shop) nav.push({ name: "business" });
  };

  if (!loaded) return <ViewShell title="Магазин" onBack={nav.pop}><p className="p-8 text-center text-sm text-muted-foreground">Загрузка…</p></ViewShell>;
  if (mine.data?.staff) return <ViewShell title="Магазин" onBack={nav.pop}><p className="p-8 text-center text-sm text-muted-foreground">Данные магазина меняет только владелец.</p></ViewShell>;

  return (
    <ViewShell title={shop ? "Данные магазина" : "Создать магазин"} onBack={nav.pop} testId="shop-setup">
      <form className="space-y-4 px-4 pt-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {!shop && <p className="rounded-2xl bg-primary/10 p-3 text-xs text-foreground">Магазин в CUBE бесплатный: собственная витрина, каталог, заказы через чат, отзывы и кабинет с аналитикой.</p>}
        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Обложка и логотип</p>
          <div className="relative">
            <button type="button" onClick={() => coverInput.current?.click()} aria-label="Загрузить обложку" className="block h-28 w-full overflow-hidden rounded-2xl border border-dashed border-border">
              {cover ? <MarketPhoto path={cover} alt="Обложка магазина" className="h-full w-full" /> : <span className="grid h-full place-items-center text-xs text-muted-foreground"><span className="flex items-center gap-1.5"><ImagePlus size={16} /> Обложка</span></span>}
            </button>
            <button type="button" onClick={() => logoInput.current?.click()} aria-label="Загрузить логотип" className="absolute -bottom-4 left-3 h-16 w-16 overflow-hidden rounded-2xl border-2 border-background bg-secondary">
              {logo ? <MarketPhoto path={logo} alt="Логотип магазина" className="h-full w-full" /> : <span className="grid h-full place-items-center text-[10px] text-muted-foreground">Лого</span>}
            </button>
          </div>
          <input ref={coverInput} type="file" accept="image/*" hidden aria-label="Файл обложки" onChange={(e) => upload(e.target.files?.[0], setCover)} />
          <input ref={logoInput} type="file" accept="image/*" hidden aria-label="Файл логотипа" onChange={(e) => upload(e.target.files?.[0], setLogo)} />
        </div>
        <div className="pt-3" />
        <Field label="Название магазина"><input className="market-input" maxLength={60} value={form.name} onChange={set("name")} aria-label="Название магазина" /></Field>
        <Field label="Username магазина" hint="Латиница, цифры и «_», от 3 символов"><input className="market-input" maxLength={31} value={form.username} onChange={set("username")} aria-label="Username магазина" placeholder="my_shop" autoCapitalize="none" /></Field>
        <Field label="Описание"><textarea className="market-input min-h-24" maxLength={2000} value={form.description} onChange={set("description")} aria-label="Описание магазина" /></Field>
        <Field label="Категории товаров" hint="Через запятую — они станут разделами каталога"><input className="market-input" value={form.categories} onChange={set("categories")} aria-label="Категории товаров" placeholder="Пледы, Полотенца, Постельное бельё" /></Field>
        <Field label="Контактная информация"><textarea className="market-input min-h-16" maxLength={500} value={form.contacts} onChange={set("contacts")} aria-label="Контактная информация" /></Field>
        <Field label="График работы"><input className="market-input" maxLength={300} value={form.working_hours} onChange={set("working_hours")} aria-label="График работы" placeholder="Пн–Сб 10:00–19:00" /></Field>
        <Field label="Условия доставки"><textarea className="market-input min-h-16" maxLength={1000} value={form.delivery_terms} onChange={set("delivery_terms")} aria-label="Условия доставки магазина" /></Field>
        <Field label="Условия оплаты" hint="Оплата согласуется с покупателем в чате"><textarea className="market-input min-h-16" maxLength={1000} value={form.payment_terms} onChange={set("payment_terms")} aria-label="Условия оплаты" /></Field>
        <button type="submit" disabled={busy} className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{shop ? "Сохранить" : "Создать магазин"}</button>
      </form>
    </ViewShell>
  );
}
