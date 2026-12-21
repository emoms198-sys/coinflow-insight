import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useInvalidateMarket, useMarketNav } from "./api";
import { ViewShell } from "./shared";

interface Report { id: string; reason: string; details: string; created_at: string; listing_id: string | null; shop_id: string | null; review_id: string | null; listings: { title: string; status: string } | null; shops: { name: string; is_blocked: boolean } | null; reviews: { body: string; status: string } | null }

/** Open complaints for moderators: block the listing, shop or review, or dismiss the complaint. */
export default function Moderation() {
  const nav = useMarketNav();
  const invalidate = useInvalidateMarket();
  const reports = useQuery({
    queryKey: ["market", "reports"],
    queryFn: async () => {
      const { data, error } = await supabase.from("market_reports").select("*, listings(title,status), shops(name,is_blocked), reviews(body,status)").eq("status", "open").order("created_at", { ascending: false }).order("id").limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as Report[];
    },
  });
  const act = async (kind: string, id: string, block: boolean, done: string) => {
    const { error } = await supabase.rpc("moderate_market", { _kind: kind, _id: id, _block: block });
    if (error) toast.error("Действие доступно только модераторам"); else { toast.success(done); invalidate(); }
  };
  return (
    <ViewShell title="Модерация Market" onBack={nav.pop} testId="moderation">
      <div className="space-y-3 px-4 pt-2">
        {reports.isLoading && <p className="py-10 text-center text-sm text-muted-foreground">Загрузка…</p>}
        {!reports.isLoading && (reports.data ?? []).length === 0 && <p className="py-14 text-center text-sm text-muted-foreground">Открытых жалоб нет</p>}
        {(reports.data ?? []).map((report) => {
          const kind = report.listing_id ? "listing" : report.shop_id ? "shop" : "review";
          const targetId = (report.listing_id ?? report.shop_id ?? report.review_id)!;
          const title = report.listings?.title ?? report.shops?.name ?? report.reviews?.body ?? "Объект удалён";
          return (
            <article key={report.id} className="space-y-2 rounded-2xl border border-border bg-card p-3" data-testid="report">
              <p className="text-[11px] text-muted-foreground">{kind === "listing" ? "Объявление" : kind === "shop" ? "Магазин" : "Отзыв"} · {new Date(report.created_at).toLocaleDateString("ru-RU")}</p>
              <p className="line-clamp-2 text-sm font-semibold text-foreground">{title}</p>
              <p className="text-xs text-foreground">{report.reason}{report.details ? ` — ${report.details}` : ""}</p>
              <div className="flex flex-wrap gap-2">
                {kind === "listing" && <button type="button" className="rounded-xl bg-secondary px-3 py-2 text-xs font-semibold text-foreground" onClick={() => nav.push({ name: "listing", id: targetId })}>Открыть</button>}
                {kind === "shop" && <button type="button" className="rounded-xl bg-secondary px-3 py-2 text-xs font-semibold text-foreground" onClick={() => nav.push({ name: "shop", id: targetId })}>Открыть</button>}
                <button type="button" className="rounded-xl bg-expense/15 px-3 py-2 text-xs font-semibold text-expense" onClick={() => act(kind, targetId, true, kind === "review" ? "Отзыв скрыт" : "Заблокировано")}>{kind === "review" ? "Скрыть отзыв" : "Заблокировать"}</button>
                <button type="button" className="rounded-xl bg-secondary px-3 py-2 text-xs font-semibold text-muted-foreground" onClick={() => act("report", report.id, false, "Жалоба отклонена")}>Отклонить жалобу</button>
              </div>
            </article>
          );
        })}
      </div>
    </ViewShell>
  );
}
