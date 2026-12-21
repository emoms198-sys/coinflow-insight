import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Review } from "@/lib/market/types";
import { marketError } from "@/lib/market/catalog";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { PhotoViewer } from "@/components/PhotoViewer";
import { personLabel, useInvalidateMarket, usePeople, useReviews } from "./api";
import { MarketPhoto, photoUrl } from "./photos";
import { ReportButton, Stars } from "./shared";

/** Real reviews of a shop. The shop may answer publicly; it has no way to remove a review. */
export function Reviews({ shopId, canReply, limit, tone = "app" }: { shopId: string; canReply?: boolean; limit?: number; tone?: "app" | "shop" | "biz" }) {
  const reviews = useReviews(shopId);
  const rows = (reviews.data ?? []).slice(0, limit ?? 1000);
  const people = usePeople(rows.map((review) => review.buyer_id));
  const invalidate = useInvalidateMarket();
  const [replyId, setReplyId] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const muted = tone === "shop" ? "shop-muted" : tone === "biz" ? "biz-muted" : "text-muted-foreground";
  const card = tone === "shop" ? "shop-card shop-card-solid p-3" : tone === "biz" ? "biz-row" : "rounded-2xl border border-border bg-card p-3";
  const input = tone === "biz" ? "biz-input" : "market-input";

  const send = async (review: Review) => {
    const { error } = await supabase.rpc("reply_review", { _review_id: review.id, _reply: reply });
    if (error) { toast.error(marketError(error.message)); return; }
    toast.success("Ответ опубликован");
    setReplyId(null); setReply(""); invalidate("reviews");
  };

  if (reviews.isLoading) return <p className={`text-xs ${muted}`}>Загрузка отзывов…</p>;
  if (!rows.length) return <p className={`text-xs ${muted}`} data-testid="reviews-empty">Отзывов пока нет. Они появляются только после выполненных заказов.</p>;
  return (
    <div className="space-y-2" data-testid="reviews">
      {rows.map((review) => {
        const person = people.data?.[review.buyer_id];
        return (
          <article key={review.id} className={`${card} space-y-2`} data-testid="review">
            <div className="flex items-center gap-2">
              <ChatAvatar path={person?.avatar_url} name={personLabel(person)} className="h-8 w-8" />
              <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold">{personLabel(person)}</p><p className={`text-[10px] ${muted}`}>{new Date(review.created_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}</p></div>
              <Stars value={review.rating} label="Оценка" size={13} />
            </div>
            <p className={`text-[11px] ${muted}`}>Качество товара: {review.quality}/5 · Обслуживание: {review.service}/5</p>
            {review.body && <p className="whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{review.body}</p>}
            {review.photos.length > 0 && <div className="flex gap-2 overflow-x-auto">{review.photos.map((path) => <button key={path} type="button" aria-label="Открыть фото отзыва" onClick={async () => setPhoto(await photoUrl(path))}><MarketPhoto path={path} alt="Фото отзыва" className="h-16 w-16 rounded-xl" /></button>)}</div>}
            {review.reply && <div className="rounded-xl bg-foreground/5 p-2.5" data-testid="review-reply"><p className={`text-[10px] font-semibold ${muted}`}>Ответ магазина</p><p className="whitespace-pre-wrap text-xs [overflow-wrap:anywhere]">{review.reply}</p></div>}
            <div className="flex items-center justify-between gap-2">
              {canReply ? <button type="button" className={`text-xs font-semibold ${tone === "biz" ? "biz-amber" : "text-primary"}`} onClick={() => { setReplyId(replyId === review.id ? null : review.id); setReply(review.reply ?? ""); }}>{review.reply ? "Изменить ответ" : "Ответить"}</button> : <span />}
              <ReportButton target={{ review_id: review.id }} className={`inline-flex items-center gap-1.5 text-[11px] ${muted}`} />
            </div>
            {replyId === review.id && (
              <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); send(review); }}>
                <textarea className={`${input} min-h-20`} maxLength={2000} aria-label="Ответ на отзыв" value={reply} onChange={(e) => setReply(e.target.value)} />
                <button type="submit" disabled={!reply.trim()} className={tone === "biz" ? "biz-btn w-full" : "w-full rounded-xl bg-primary py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"}>Опубликовать ответ</button>
              </form>
            )}
          </article>
        );
      })}
      <PhotoViewer src={photo} alt="Фото отзыва" onClose={() => setPhoto(null)} />
    </div>
  );
}
