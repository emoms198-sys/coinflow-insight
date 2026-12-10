import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { supabase } from "@/integrations/supabase/client";
import { isValidUsername, normalizeUsername } from "@/lib/chat/utils";
import type { ChatProfile } from "@/lib/chat/types";
import { toast } from "sonner";

interface Props {
  userId: string;
  email?: string;
  profile: ChatProfile | null;
  open: boolean;
  onSaved: (profile: ChatProfile) => void;
}

export function ChatProfileSetup({ userId, email, profile, open, onSaved }: Props) {
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setUsername(profile?.username || "");
    setFullName(profile?.full_name || email?.split("@")[0] || "");
    setBio(profile?.bio || "");
  }, [profile, email, open]);

  const save = async () => {
    const normalized = normalizeUsername(username);
    if (!isValidUsername(normalized)) {
      toast.error("Username: 3–20 латинских букв, цифр или _");
      return;
    }
    if (!fullName.trim()) {
      toast.error("Укажите имя");
      return;
    }
    setSaving(true);
    const payload = {
      id: userId,
      username: normalized,
      full_name: fullName.trim(),
      bio: bio.trim(),
      last_seen_at: new Date().toISOString(),
    };
    const { data, error } = await supabase.from("profiles").upsert(payload).select("id,username,full_name,bio,avatar_url,last_seen_at").single();
    if (error) {
      toast.error(error.code === "23505" ? "Этот username уже занят" : error.message);
      setSaving(false);
      return;
    }
    await supabase.from("user_privacy_settings").upsert({ user_id: userId });
    toast.success("Профиль Cube Chat готов");
    onSaved(data as ChatProfile);
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={() => undefined}>
      <DialogContent className="max-w-md" onInteractOutside={(event) => event.preventDefault()} onEscapeKeyDown={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Ваш профиль в Cube Chat</DialogTitle>
          <DialogDescription>Username нужен для поиска и личных сообщений. Его можно изменить позже.</DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3 py-2">
          <Avatar className="h-14 w-14">
            <AvatarImage src={profile?.avatar_url || undefined} />
            <AvatarFallback className="bg-primary/15 text-primary text-lg">{fullName.trim().slice(0, 1).toUpperCase() || "C"}</AvatarFallback>
          </Avatar>
          <p className="text-sm text-muted-foreground">Telegram ID и другие служебные данные не видны собеседникам.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="chat-name">Имя</Label>
          <Input id="chat-name" value={fullName} maxLength={80} onChange={(event) => setFullName(event.target.value)} placeholder="Александр" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="chat-username">Username</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">@</span>
            <Input id="chat-username" className="pl-7" value={username} maxLength={20} onChange={(event) => setUsername(event.target.value)} placeholder="alexander" autoCapitalize="none" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="chat-bio">О себе <span className="text-muted-foreground">(необязательно)</span></Label>
          <Textarea id="chat-bio" value={bio} maxLength={500} onChange={(event) => setBio(event.target.value)} placeholder="Пара слов о ваших целях и интересах" />
        </div>
        <Button className="w-full" onClick={save} disabled={saving}>{saving ? "Сохраняем…" : profile?.username ? "Сохранить профиль" : "Продолжить"}</Button>
      </DialogContent>
    </Dialog>
  );
}
