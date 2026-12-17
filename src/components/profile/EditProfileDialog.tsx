import { useEffect, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ChatAvatar } from "@/components/chat/ChatAvatar";
import { supabase } from "@/integrations/supabase/client";
import { isValidUsername, normalizeUsername } from "@/lib/chat/utils";
import { useFinance } from "@/contexts/FinanceContext";
import { useMyProfile } from "@/hooks/useProfile";

export function EditProfileDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useFinance();
  const { data: profile, save } = useMyProfile();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [bio, setBio] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !profile) return;
    setFullName(profile.fullName || profile.email?.split("@")[0] || "");
    setUsername(profile.username || "");
    setBio(profile.bio || "");
    // Only when the dialog opens: typing must not be overwritten by a background refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const uploadAvatar = async (file?: File) => {
    if (!file || !profile) return;
    if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
      toast.error(t("Выберите изображение до 5 МБ", "Choose an image up to 5 MB"));
      return;
    }
    setUploading(true);
    const extension = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
    const path = `user/${profile.id}/${crypto.randomUUID()}.${extension}`;
    const { error } = await supabase.storage.from("chat-avatars").upload(path, file, { contentType: file.type });
    if (error) {
      toast.error(t("Не удалось загрузить фотографию. Попробуйте ещё раз.", "Could not upload the photo. Try again."));
    } else {
      const result = await save({ avatar_url: path });
      if (result.error) toast.error(t("Фотография загружена, но не сохранилась в профиле. Попробуйте ещё раз.", "The photo was uploaded but not saved to the profile. Try again."));
      else toast.success(t("Фотография обновлена", "Photo updated"));
    }
    setUploading(false);
  };

  const submit = async () => {
    if (!profile) return;
    const name = fullName.trim();
    const normalized = normalizeUsername(username);
    if (!name) {
      toast.error(t("Укажите имя", "Enter your name"));
      return;
    }
    if (normalized && !isValidUsername(normalized)) {
      toast.error(t("Username: 3–20 латинских букв, цифр или _", "Username: 3–20 Latin letters, digits or _"));
      return;
    }
    if (!normalized && profile.username) {
      toast.error(t("Username нужен для чатов — его можно изменить, но не удалить", "Chats need a username — you can change it but not remove it"));
      return;
    }
    setSaving(true);
    const result = await save({ full_name: name, bio: bio.trim(), username: normalized || null });
    setSaving(false);
    if (result.error) {
      toast.error(result.code === "23505"
        ? t("Этот username уже занят", "This username is taken")
        : t("Не удалось сохранить профиль. Проверьте соединение и попробуйте ещё раз.", "Could not save the profile. Check your connection and try again."));
      return;
    }
    toast.success(t("Профиль сохранён", "Profile saved"));
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Редактировать профиль", "Edit profile")}</DialogTitle>
          <DialogDescription>{t("Имя, username и фото видны и в чатах Cube.", "Your name, username and photo are also shown in Cube chats.")}</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 py-1">
          <ChatAvatar path={profile?.avatarPath} name={fullName || "Cube"} className="h-16 w-16" fallbackClassName="bg-primary/15 text-primary text-xl" />
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-primary">
            <Camera size={16} />
            {uploading ? t("Загружаем…", "Uploading…") : t("Загрузить фотографию", "Upload a photo")}
            <input type="file" accept="image/*" className="hidden" disabled={uploading} data-testid="avatar-input" onChange={(event) => { uploadAvatar(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-name">{t("Имя", "Name")}</Label>
          <Input id="profile-name" value={fullName} maxLength={80} onChange={(event) => setFullName(event.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-username">Username</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
            <Input id="profile-username" className="pl-7" value={username} maxLength={20} autoCapitalize="none" onChange={(event) => setUsername(event.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="profile-bio">{t("О себе", "About")}</Label>
          <Textarea id="profile-bio" value={bio} maxLength={500} onChange={(event) => setBio(event.target.value)} />
        </div>
        <Button className="w-full" onClick={submit} disabled={saving || uploading}>{saving ? t("Сохраняем…", "Saving…") : t("Сохранить", "Save")}</Button>
      </DialogContent>
    </Dialog>
  );
}
