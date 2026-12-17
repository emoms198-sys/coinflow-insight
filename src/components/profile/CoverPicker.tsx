import { useState } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PROFILE_COVERS, getCover } from "@/lib/profile/covers";
import { useFinance } from "@/contexts/FinanceContext";
import { useMyProfile } from "@/hooks/useProfile";

export function CoverPicker({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useFinance();
  const { data: profile, save } = useMyProfile();
  const [pending, setPending] = useState<string | null>(null);
  const current = getCover(profile?.coverId).id;

  const choose = async (id: string) => {
    if (pending || id === current) return;
    setPending(id);
    const result = await save({ cover_id: id });
    setPending(null);
    if (result.error) toast.error(t("Не удалось сохранить обложку. Попробуйте ещё раз.", "Could not save the cover. Try again."));
    else onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Обложка профиля", "Profile cover")}</DialogTitle>
          <DialogDescription>{t("Выберите пейзаж, который вас вдохновляет.", "Pick a landscape that inspires you.")}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {PROFILE_COVERS.map((cover) => {
            const selected = cover.id === current;
            return (
              <button
                key={cover.id}
                type="button"
                onClick={() => choose(cover.id)}
                aria-pressed={selected}
                disabled={!!pending}
                data-testid={`cover-${cover.id}`}
                className={`relative aspect-[3/2] overflow-hidden rounded-xl border-2 text-left transition-all ${selected ? "border-primary shadow-lg" : "border-transparent"} ${pending === cover.id ? "opacity-60" : ""}`}
              >
                <img src={cover.thumb} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-photo/85 to-photo/0 px-2 pb-1.5 pt-5 text-[11px] font-medium text-photo-foreground">
                  {t(cover.titleRu, cover.titleEn)}
                </span>
                {selected && (
                  <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-primary text-primary-foreground">
                    <Check size={12} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
