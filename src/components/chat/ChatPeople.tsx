import { useCallback, useEffect, useState } from "react";
import { Search, UserPlus, MessageCircle, Check, X, Trash2, Ban, User } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { ChatAvatar } from "./ChatAvatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProfile } from "@/lib/chat/types";
import { displayName } from "@/lib/chat/utils";
import { toast } from "sonner";

interface ContactRequest {
  id: string;
  sender_id: string;
  recipient_id: string;
  status: string;
  created_at: string;
}

interface Props {
  userId: string;
  onOpenConversation: (id: string) => void;
}

export function ChatPeople({ userId, onOpenConversation }: Props) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ChatProfile[]>([]);
  const [contacts, setContacts] = useState<ChatProfile[]>([]);
  const [requests, setRequests] = useState<ContactRequest[]>([]);
  const [blocked, setBlocked] = useState<ChatProfile[]>([]);
  const [profiles, setProfiles] = useState<Record<string, ChatProfile>>({});
  const [selected, setSelected] = useState<ChatProfile | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const [contactRes, requestRes, blockRes] = await Promise.all([
      supabase.from("contacts").select("contact_id").eq("user_id", userId),
      supabase.from("contact_requests").select("id,sender_id,recipient_id,status,created_at").eq("status", "pending").or(`sender_id.eq.${userId},recipient_id.eq.${userId}`),
      supabase.from("user_blocks").select("blocked_id").eq("blocker_id", userId),
    ]);
    const ids = [...new Set([
      ...(contactRes.data || []).map((row) => row.contact_id),
      ...(blockRes.data || []).map((row) => row.blocked_id),
      ...(requestRes.data || []).flatMap((row) => [row.sender_id, row.recipient_id]),
    ])];
    let profileMap: Record<string, ChatProfile> = {};
    if (ids.length) {
      const { data, error } = await supabase.rpc("get_cube_profiles", { _ids: ids });
      if (!error) {
        profileMap = Object.fromEntries((data || []).map((profile) => [profile.id, profile as ChatProfile]));
        setProfiles(profileMap);
      }
    } else setProfiles({});
    setContacts((contactRes.data || []).map((row) => profileMap[row.contact_id]).filter(Boolean));
    setBlocked((blockRes.data || []).map((row) => profileMap[row.blocked_id]).filter(Boolean));
    setRequests((requestRes.data || []) as ContactRequest[]);
  }, [userId]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      if (query.trim().length < 2) { setResults([]); return; }
      setLoading(true);
      const { data, error } = await supabase.rpc("search_cube_users", { _query: query.trim(), _limit: 30 });
      if (error) toast.error(error.message);
      else setResults((data || []) as ChatProfile[]);
      setLoading(false);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  const sendRequest = async (id: string) => {
    const { error } = await supabase.rpc("send_contact_request", { _recipient_id: id });
    if (error) toast.error(error.message); else { toast.success("Запрос отправлен"); load(); }
  };

  const openDirect = async (id: string) => {
    const { data, error } = await supabase.rpc("create_direct_conversation", { _target_id: id });
    if (error) toast.error(error.message); else onOpenConversation(data);
  };

  const respond = async (id: string, accept: boolean) => {
    const { error } = await supabase.rpc("respond_contact_request", { _request_id: id, _accept: accept });
    if (error) toast.error(error.message); else load();
  };

  const removeContact = async (id: string) => {
    if (!window.confirm("Удалить пользователя из контактов? Переписка сохранится.")) return;
    const { error } = await supabase.from("contacts").delete().eq("user_id", userId).eq("contact_id", id);
    if (error) toast.error(error.message); else load();
  };

  const block = async (id: string) => {
    if (!window.confirm("Заблокировать пользователя? Он не сможет писать и приглашать вас.")) return;
    const { error } = await supabase.rpc("block_cube_user", { _blocked_id: id });
    if (error) toast.error(error.message); else { setSelected(null); load(); }
  };

  const unblock = async (id: string) => {
    const { error } = await supabase.from("user_blocks").delete().eq("blocker_id", userId).eq("blocked_id", id);
    if (error) toast.error(error.message); else load();
  };

  const reportUser = async (id: string) => {
    const reason = window.prompt("Причина жалобы на пользователя");
    if (!reason?.trim()) return;
    const { error } = await supabase.from("chat_reports").insert({ reporter_id: userId, reported_user_id: id, reason: reason.trim() });
    if (error) toast.error(error.message); else toast.success("Жалоба отправлена");
  };

  const renderProfile = (profile: ChatProfile, actions: React.ReactNode) => (
    <div key={profile.id} className="flex items-center gap-3 rounded-xl border border-border bg-card p-3">
      <button className="flex items-center gap-3 flex-1 min-w-0 text-left" onClick={() => setSelected(profile)}>
        <ChatAvatar path={profile.avatar_url} name={displayName(profile.username, profile.full_name)} />
        <div className="min-w-0">
          <p className="font-medium truncate">{displayName(profile.username, profile.full_name)}</p>
          <p className="text-xs text-muted-foreground truncate">@{profile.username}</p>
        </div>
      </button>
      <div className="flex gap-1">{actions}</div>
    </div>
  );

  const incoming = requests.filter((request) => request.recipient_id === userId);
  const outgoing = requests.filter((request) => request.sender_id === userId);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
        <Input value={query} onChange={(event) => setQuery(event.target.value)} className="pl-10" placeholder="Имя или @username" autoCapitalize="none" />
      </div>
      {query.trim().length >= 2 ? (
        <div className="space-y-2">
          <h3 className="text-sm font-medium text-muted-foreground">Результаты поиска</h3>
          {loading && <p className="text-sm text-muted-foreground">Ищем…</p>}
          {!loading && results.length === 0 && <p className="text-sm text-muted-foreground">Никого не нашли</p>}
          {results.filter((profile) => profile.id !== userId).map((profile) => renderProfile(profile, <>
            <Button size="icon" variant="ghost" aria-label="Написать" onClick={() => openDirect(profile.id)}><MessageCircle size={18} /></Button>
            <Button size="icon" variant="ghost" aria-label="Добавить в контакты" onClick={() => sendRequest(profile.id)}><UserPlus size={18} /></Button>
          </>))}
        </div>
      ) : (
        <Tabs defaultValue="contacts">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="contacts">Контакты</TabsTrigger>
            <TabsTrigger value="requests">Запросы {incoming.length > 0 && `(${incoming.length})`}</TabsTrigger>
            <TabsTrigger value="blocked">Блокировки</TabsTrigger>
          </TabsList>
          <TabsContent value="contacts" className="space-y-2 mt-4">
            {contacts.length === 0 && <div className="text-center py-10"><User className="mx-auto mb-3 text-muted-foreground" /><p className="text-sm text-muted-foreground">Найдите людей по имени или username</p></div>}
            {contacts.map((profile) => renderProfile(profile, <>
              <Button size="icon" variant="ghost" aria-label="Написать" onClick={() => openDirect(profile.id)}><MessageCircle size={18} /></Button>
              <Button size="icon" variant="ghost" aria-label="Удалить из контактов" onClick={() => removeContact(profile.id)}><Trash2 size={17} /></Button>
            </>))}
          </TabsContent>
          <TabsContent value="requests" className="space-y-4 mt-4">
            {incoming.map((request) => {
              const profile = profiles[request.sender_id];
              return profile ? <div key={request.id}>{renderProfile(profile, <><Button size="icon" variant="ghost" aria-label="Принять" onClick={() => respond(request.id, true)}><Check size={18} /></Button><Button size="icon" variant="ghost" aria-label="Отклонить" onClick={() => respond(request.id, false)}><X size={18} /></Button></>)}</div> : null;
            })}
            {outgoing.map((request) => {
              const profile = profiles[request.recipient_id];
              return profile ? <div key={request.id}>{renderProfile(profile, <span className="text-xs text-muted-foreground whitespace-nowrap">Ожидает</span>)}</div> : null;
            })}
            {requests.length === 0 && <p className="text-sm text-muted-foreground text-center py-10">Новых запросов нет</p>}
          </TabsContent>
          <TabsContent value="blocked" className="space-y-2 mt-4">
            {blocked.map((profile) => renderProfile(profile, <Button size="sm" variant="outline" onClick={() => unblock(profile.id)}>Разблокировать</Button>))}
            {blocked.length === 0 && <p className="text-sm text-muted-foreground text-center py-10">Заблокированных пользователей нет</p>}
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="max-w-sm">
          {selected && <>
            <DialogHeader className="items-center text-center">
              <ChatAvatar path={selected.avatar_url} name={displayName(selected.username, selected.full_name)} className="h-20 w-20" fallbackClassName="text-2xl" />
              <DialogTitle>{displayName(selected.username, selected.full_name)}</DialogTitle>
              <DialogDescription>@{selected.username}</DialogDescription>
            </DialogHeader>
            {selected.bio && <p className="text-sm whitespace-pre-wrap">{selected.bio}</p>}
            <Button onClick={() => openDirect(selected.id)}><MessageCircle size={17} /> Написать</Button>
            <Button variant="outline" onClick={() => sendRequest(selected.id)}><UserPlus size={17} /> Добавить в контакты</Button>
            <Button variant="ghost" className="text-destructive" onClick={() => block(selected.id)}><Ban size={17} /> Заблокировать</Button>
            <Button variant="ghost" onClick={() => reportUser(selected.id)}>Пожаловаться на пользователя</Button>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
