import { useEffect, useRef, useState } from "react";
import { ImagePlus, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { CATEGORIES, listingProblems, marketError } from "@/lib/market/catalog";
import { useInvalidateMarket, useListing, useMarketNav, useShop } from "./api";
import { MarketPhoto, removeMarketPhotos, uploadMarketPhoto } from "./photos";
import { Field, ViewShell } from "./shared";

const list = (text: string) => [...new Set(text.split(",").map((item) => item.trim()).filter(Boolean))].slice(0, 30);

/** One form for a private ad and for a shop product: a shop product is the same record shown in the catalogue and, when switched on, in the common feed. */
export default function ListingEditor({ id, shopId }: { id?: string; shopId?: string }) {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const existing = useListing(id ?? "00000000-0000-0000-0000-000000000000");
  const shopKey = id ? existing.data?.shop_id : shopId;
  const shop = useShop(shopKey);
  const fileInput = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState(!id);
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploaded, setUploaded] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [shopCategory, setShopCategory] = useState("");
  const [price, setPrice] = useState("");
  const [discount, setDiscount] = useState("");
  const [cost, setCost] = useState("");
  const [stock, setStock] = useState("");
  const [condition, setCondition] = useState<"new" | "used">("new");
  const [region, setRegion] = useState("");
  const [delivery, setDelivery] = useState("");
  const [sizes, setSizes] = useState("");
  const [colors, setColors] = useState("");
  const [attributes, setAttributes] = useState<{ name: string; value: string }[]>([]);
  const [status, setStatus] = useState("active");
  const [inFeed, setInFeed] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const row = existing.data;
    if (!id || !row || loaded) return;
    setPhotos(row.photos); setTitle(row.title); setDescription(row.description); setCategory(row.category); setShopCategory(row.shop_category);
    setPrice(String(row.price)); setDiscount(row.discount_price != null ? String(row.discount_price) : ""); setStock(row.stock != null ? String(row.stock) : "");
    setCondition(row.condition); setRegion(row.region); setDelivery(row.delivery); setSizes(row.sizes.join(", ")); setColors(row.colors.join(", "));
    setAttributes(row.attributes ?? []); setStatus(row.status); setInFeed(row.in_feed);
    if (row.shop_id) supabase.from("listing_private").select("cost_price").eq("listing_id", row.id).maybeSingle().then(({ data }) => { if (data?.cost_price != null) setCost(String(data.cost_price)); });
    setLoaded(true);
  }, [existing.data, id, loaded]);

  const forShop = !!shopKey;
  const blocked = existing.data?.status === "blocked";

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 10 - photos.length)) {
        if (!file.type.startsWith("image/")) { toast.error("Можно загружать только изображения"); continue; }
        if (file.size > 10 * 1024 * 1024) { toast.error("Фото больше 10 МБ"); continue; }
        const path = await uploadMarketPhoto(nav.userId, file);
        setPhotos((prev) => [...prev, path]); setUploaded((prev) => [...prev, path]);
      }
    } catch { toast.error("Не удалось загрузить фото"); }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  const save = async () => {
    const problems = listingProblems({ title, price, discount, category, photos });
    if (problems.length) { toast.error(problems[0]); return; }
    if (busy) return;
    setBusy(true);
    const payload: Record<string, unknown> = {
      title: title.trim(), description: description.trim(), category, shop_category: forShop ? shopCategory.trim() : "", price: Math.round(Number(price)),
      discount_price: discount === "" ? null : Math.round(Number(discount)), condition, region: region.trim(), delivery: delivery.trim(),
      sizes: list(sizes), colors: list(colors), attributes: attributes.filter((row) => row.name.trim() && row.value.trim()).map((row) => ({ name: row.name.trim(), value: row.value.trim() })).slice(0, 30),
      photos, in_feed: forShop ? inFeed : true,
    };
    if (!blocked) payload.status = status;
    let listingId = id;
    let error;
    if (id) ({ error } = await supabase.from("listings").update(payload as never).eq("id", id));
    else {
      const insert = { ...payload, seller_id: nav.userId, shop_id: shopKey ?? null, stock: forShop && stock !== "" ? Math.max(0, Math.round(Number(stock))) : null };
      const result = await supabase.from("listings").insert(insert as never).select("id").single();
      error = result.error; listingId = result.data?.id;
    }
    if (!error && forShop && listingId) ({ error } = await supabase.from("listing_private").upsert({ listing_id: listingId, cost_price: cost === "" ? null : Math.max(0, Number(cost)) } as never));
    setBusy(false);
    if (error) { toast.error(marketError(error.message)); return; }
    const kept = new Set(photos);
    removeMarketPhotos([...(existing.data?.photos ?? []), ...uploaded].filter((path) => !kept.has(path) && path.startsWith(nav.userId + "/")));
    invalidate();
    toast.success(id ? "Изменения сохранены" : forShop ? "Товар добавлен в каталог" : "Объявление опубликовано");
    nav.pop();
  };

  const remove = async () => {
    if (!id) return;
    const { error } = await supabase.from("listings").delete().eq("id", id);
    if (error) { toast.error(marketError(error.message)); return; }
    removeMarketPhotos((existing.data?.photos ?? []).filter((path) => path.startsWith(nav.userId + "/")));
    invalidate(); toast.success("Объявление удалено");
    nav.pop();
  };

  if (id && !loaded) return <ViewShell title="Редактирование" onBack={nav.pop}><p className="p-8 text-center text-sm text-muted-foreground">{existing.isLoading ? "Загрузка…" : "Объявление недоступно"}</p></ViewShell>;

  return (
    <ViewShell title={id ? "Редактирование" : forShop ? "Новый товар" : "Новое объявление"} onBack={() => { if (!id) removeMarketPhotos(uploaded); nav.pop(); }} testId="listing-editor">
      <form className="space-y-4 px-4 pt-2" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {forShop && shop.data && <p className="rounded-xl bg-primary/10 px-3 py-2 text-xs text-foreground">Товар магазина «{shop.data.name}». Цена и наличие едины для каталога и ленты объявлений.</p>}
        {blocked && <p className="rounded-xl bg-expense/10 px-3 py-2 text-xs text-expense">Объявление заблокировано модератором. Вернуть его в ленту может только модератор.</p>}

        <div>
          <p className="mb-1 text-xs font-medium text-muted-foreground">Фотографии ({photos.length}/10) — первая станет обложкой</p>
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {photos.map((path) => (
              <div key={path} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl" data-testid="editor-photo">
                <MarketPhoto path={path} alt="Фото товара" className="h-full w-full" />
                <button type="button" aria-label="Удалить фото" onClick={() => setPhotos((prev) => prev.filter((item) => item !== path))} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-background/80"><X size={13} /></button>
              </div>
            ))}
            {photos.length < 10 && <button type="button" disabled={uploading} onClick={() => fileInput.current?.click()} className="grid h-24 w-24 shrink-0 place-items-center rounded-2xl border border-dashed border-border text-muted-foreground"><span className="flex flex-col items-center gap-1 text-[11px]"><ImagePlus size={20} />{uploading ? "Загрузка…" : "Добавить"}</span></button>}
          </div>
          <input ref={fileInput} type="file" accept="image/*" multiple hidden aria-label="Загрузить фотографии товара" onChange={(e) => addPhotos(e.target.files)} />
        </div>

        <Field label="Название"><input className="market-input" maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Название товара" /></Field>
        <Field label="Категория">
          <Select value={category} onValueChange={setCategory}><SelectTrigger aria-label="Категория"><SelectValue placeholder="Выберите категорию" /></SelectTrigger><SelectContent>{CATEGORIES.map((item) => <SelectItem key={item.id} value={item.id}>{item.label}</SelectItem>)}</SelectContent></Select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Цена, ₽"><input className="market-input" type="number" inputMode="numeric" min="0" value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Цена" /></Field>
          <Field label="Цена со скидкой, ₽"><input className="market-input" type="number" inputMode="numeric" min="0" value={discount} onChange={(e) => setDiscount(e.target.value)} aria-label="Цена со скидкой" placeholder="необязательно" /></Field>
        </div>
        {forShop && (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Себестоимость, ₽" hint="Видна только магазину"><input className="market-input" type="number" inputMode="numeric" min="0" value={cost} onChange={(e) => setCost(e.target.value)} aria-label="Себестоимость" /></Field>
            {id ? <Field label="В наличии" hint="Меняется в разделе «Склад»"><input className="market-input" value={stock === "" ? "без учёта" : stock} disabled aria-label="В наличии" /></Field>
              : <Field label="Количество в наличии" hint="Пусто — без учёта остатков"><input className="market-input" type="number" inputMode="numeric" min="0" value={stock} onChange={(e) => setStock(e.target.value)} aria-label="Количество в наличии" /></Field>}
          </div>
        )}
        {forShop && <Field label="Категория в магазине"><input className="market-input" maxLength={60} list="shop-categories" value={shopCategory} onChange={(e) => setShopCategory(e.target.value)} aria-label="Категория в магазине" placeholder="Например, «Постельное бельё»" /><datalist id="shop-categories">{(shop.data?.categories ?? []).map((item) => <option key={item} value={item} />)}</datalist></Field>}

        <div className="space-y-1"><p className="text-xs font-medium text-muted-foreground">Состояние</p><div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Состояние товара">{([["new", "Новое"], ["used", "Б/у"]] as const).map(([value, label]) => <button key={value} type="button" role="radio" aria-checked={condition === value} onClick={() => setCondition(value)} className={`rounded-xl py-2.5 text-sm font-semibold ${condition === value ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{label}</button>)}</div></div>

        <Field label="Описание"><textarea className="market-input min-h-28" maxLength={5000} value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Описание товара" /></Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Размеры" hint="Через запятую"><input className="market-input" value={sizes} onChange={(e) => setSizes(e.target.value)} aria-label="Размеры" placeholder="S, M, L" /></Field>
          <Field label="Цвета" hint="Через запятую"><input className="market-input" value={colors} onChange={(e) => setColors(e.target.value)} aria-label="Цвета" placeholder="Белый, Серый" /></Field>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Характеристики</p>
          {attributes.map((row, index) => (
            <div key={index} className="flex gap-2">
              <input className="market-input" placeholder="Название" aria-label={`Характеристика ${index + 1}: название`} value={row.name} onChange={(e) => setAttributes((prev) => prev.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} />
              <input className="market-input" placeholder="Значение" aria-label={`Характеристика ${index + 1}: значение`} value={row.value} onChange={(e) => setAttributes((prev) => prev.map((item, i) => i === index ? { ...item, value: e.target.value } : item))} />
              <button type="button" aria-label={`Удалить характеристику ${index + 1}`} onClick={() => setAttributes((prev) => prev.filter((_, i) => i !== index))} className="grid w-10 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"><X size={15} /></button>
            </div>
          ))}
          {attributes.length < 30 && <button type="button" onClick={() => setAttributes((prev) => [...prev, { name: "", value: "" }])} className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><Plus size={14} /> Добавить характеристику</button>}
        </div>

        <Field label="Местоположение"><input className="market-input" maxLength={80} value={region} onChange={(e) => setRegion(e.target.value)} aria-label="Местоположение" placeholder="Город, район" /></Field>
        <Field label="Условия доставки"><textarea className="market-input min-h-16" maxLength={500} value={delivery} onChange={(e) => setDelivery(e.target.value)} aria-label="Условия доставки" placeholder="Самовывоз, курьер, почта…" /></Field>

        {forShop && <label className="flex items-center justify-between rounded-xl bg-secondary/60 px-3 py-3 text-sm text-foreground">Показывать в общей ленте объявлений<Switch checked={inFeed} onCheckedChange={setInFeed} aria-label="Показывать в общей ленте объявлений" /></label>}
        {id && !blocked && (
          <Field label="Статус">
            <Select value={status} onValueChange={setStatus}><SelectTrigger aria-label="Статус объявления"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Опубликовано</SelectItem><SelectItem value="hidden">Скрыто</SelectItem><SelectItem value="archived">В архиве</SelectItem></SelectContent></Select>
          </Field>
        )}

        <button type="submit" disabled={busy || uploading} className="w-full rounded-xl bg-primary py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50">{id ? "Сохранить" : forShop ? "Добавить товар" : "Опубликовать объявление"}</button>
        {id && <button type="button" onClick={() => setConfirmDelete(true)} className="flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-expense"><Trash2 size={15} /> Удалить</button>}
      </form>
      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="max-w-xs rounded-3xl">
          <AlertDialogHeader><AlertDialogTitle>Удалить объявление?</AlertDialogTitle><AlertDialogDescription>Оно исчезнет из ленты, каталога и избранного покупателей. История заказов сохранится.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Отмена</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={remove}>Удалить</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ViewShell>
  );
}
