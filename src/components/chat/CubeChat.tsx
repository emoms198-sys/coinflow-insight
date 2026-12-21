import { useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle, Plus, Search, Settings2, Shield, UserRound, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ChatAvatar } from "./ChatAvatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import type { ChatProfile, ConversationSummary, ConversationType } from "@/lib/chat/types";
import { displayName } from "@/lib/chat/utils";
import { ChatProfileSetup } from "./ChatProfileSetup";
import { ChatPeople } from "./ChatPeople";
import { ChatPrivacySettings } from "./ChatPrivacySettings";
import { CreateConversationDialog } from "./CreateConversationDialog";
import { ConversationView } from "./ConversationView";
import { CommunityView } from "./CommunityView";
import { toast } from "sonner";
import MarketHome from "@/components/market/MarketHome";
import type { MarketView } from "@/components/market/api";
import { MARKET_OPEN_EVENT, readMarketLink, takeMarketRequest } from "@/components/market/open";

interface CommunityDiscovery {
  conversation_id: string;
  title: string;
  description: string;
  avatar_url: string | null;
  is_public: boolean;
  member_count: number;
  is_member: boolean;
  request_status: string | null;
}

type ChatTab = ConversationType | "market";
const tabs: { id: ChatTab; label: string }[] = [
  { id: "direct", label: "Личные" },
  { id: "group", label: "Группы" },
  { id: "community", label: "Сообщества" },
  { id: "workgroup", label: "Рабочие" },
  { id: "market", label: "Объявления" },
];

export default function CubeChat() {
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<ChatProfile | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ChatTab>("direct");
  const [marketView, setMarketView] = useState<MarketView | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [communities, setCommunities] = useState<CommunityDiscovery[]>([]);
  // A community opened from the catalogue, a link or a profile, whether or not the reader is subscribed.
  const [communityVisit, setCommunityVisit] = useState<string | null>(null);
  const refreshTimer = useRef<number | null>(null);
  const selectedRef = useRef<string | null>(null);
  useEffect(() => { selectedRef.current = selectedId ?? communityVisit; }, [selectedId, communityVisit]);

  const loadConversations = useCallback(async () => {
    const { data, error } = await supabase.rpc("list_cube_conversations");
    if (error) toast.error(error.message);
    else setConversations((data || []) as ConversationSummary[]);
  }, []);

  const loadCommunities = useCallback(async () => {
    const { data, error } = await supabase.rpc("discover_cube_communities", { _query: search.trim() });
    if (!error) setCommunities((data || []) as CommunityDiscovery[]);
  }, [search]);

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (!user) { setLoading(false); return; }
      setUserId(user.id); setEmail(user.email || "");
      const { data: ownProfile } = await supabase.from("profiles").select("id,username,full_name,bio,avatar_url,last_seen_at").eq("id", user.id).maybeSingle();
      setProfile(ownProfile as ChatProfile | null);
      setProfileOpen(!ownProfile?.username);
      if (ownProfile) await supabase.from("user_privacy_settings").upsert({ user_id: user.id }, { onConflict: "user_id", ignoreDuplicates: true });
      await loadConversations();
      setLoading(false);
    });
  }, [loadConversations]);

  useEffect(() => {
    if (!userId) return;
    const updateActivity = () => supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", userId).then(() => undefined);
    updateActivity();
    const interval = window.setInterval(updateActivity, 60000);
    const channel = supabase.channel(`cube-notifications-${userId}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_notifications", filter: `user_id=eq.${userId}` }, ({ new: notification }) => {
        if (notification.conversation_id !== selectedRef.current) {
          toast(notification.title || "Новое сообщение", {
            description: notification.body,
            action: { label: "Открыть", onClick: () => { loadConversations(); setCommunityVisit(null); setSelectedId(notification.conversation_id); } },
          });
        }
        if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
        refreshTimer.current = window.setTimeout(loadConversations, 250);
      }).subscribe();
    return () => {
      window.clearInterval(interval);
      if (refreshTimer.current) window.clearTimeout(refreshTimer.current);
      supabase.removeChannel(channel);
      updateActivity();
    };
  }, [userId, loadConversations]);

  useEffect(() => { if (activeTab === "community") loadCommunities(); }, [activeTab, loadCommunities]);

  useEffect(() => {
    if (!userId) return;
    const token = new URLSearchParams(window.location.search).get("chat_invite");
    if (!token) return;
    supabase.rpc("join_conversation_invite", { _token: token }).then(async ({ data, error }) => {
      if (error) toast.error(error.message);
      else { toast.success("Вы вступили в переписку"); await loadConversations(); setCommunityVisit(null); setSelectedId(data); }
      const url = new URL(window.location.href); url.searchParams.delete("chat_invite");
      window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    });
  }, [userId, loadConversations]);

  useEffect(() => {
    if (!userId) return;
    const shared = new URLSearchParams(window.location.search).get("community");
    if (!shared || !/^[0-9a-f-]{36}$/i.test(shared)) return;
    setActiveTab("community"); setSelectedId(null); setCommunityVisit(shared);
    const url = new URL(window.location.href); url.searchParams.delete("community");
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
  }, [userId]);

  // CUBE Market is opened by a shared link, a product or order card, or the profile button.
  useEffect(() => {
    const open = () => {
      const request = takeMarketRequest();
      if (!request) return;
      setSelectedId(null); setCommunityVisit(null); setActiveTab("market");
      setMarketView(request === "feed" ? null : request);
    };
    const link = readMarketLink();
    if (link) { setActiveTab("market"); setMarketView(link); }
    open();
    window.addEventListener(MARKET_OPEN_EVENT, open);
    return () => window.removeEventListener(MARKET_OPEN_EVENT, open);
  }, []);

  const openConversation = (id: string | null) => { setCommunityVisit(null); setSelectedId(id); };
  const openCommunity = (id: string) => { setSelectedId(null); setCommunityVisit(id); };
  const closeOpen = () => { setSelectedId(null); setCommunityVisit(null); loadConversations(); loadCommunities(); };

  const selected = conversations.find((conversation) => conversation.conversation_id === selectedId) || null;
  const openCommunityId = selected?.type === "community" ? selected.conversation_id : communityVisit;
  const isOpen = !!selected || !!communityVisit;
  const filtered = conversations.filter((conversation) => {
    if (conversation.type !== activeTab) return false;
    const name = conversation.type === "direct" ? `${conversation.other_full_name} ${conversation.other_username}` : `${conversation.title} ${conversation.description}`;
    return name.toLowerCase().includes(search.toLowerCase());
  });

  const openCreated = async (id: string) => {
    setCreateOpen(false); setPeopleOpen(false); await loadConversations(); openConversation(id);
  };

  const conversationName = (conversation: ConversationSummary) => conversation.type === "direct" ? displayName(conversation.other_username, conversation.other_full_name) : conversation.title || "Cube Chat";

  const tabsBar = <div className="grid grid-cols-5 rounded-lg bg-secondary/50 p-1" data-testid="chat-tabs">{tabs.map((tab) => <Button key={tab.id} variant="ghost" aria-pressed={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`h-9 px-0.5 text-[10px] font-medium ${activeTab === tab.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>{tab.label}</Button>)}</div>;

  if (loading) return <div className="flex justify-center items-center h-[70vh]"><div className="animate-pulse text-muted-foreground">Загружаем Cube Chat…</div></div>;

  if (activeTab === "market" && userId) return <div className="mx-auto h-full min-h-0 max-w-2xl bg-background">
    <MarketHome userId={userId} tabs={tabsBar} initial={marketView} onInitialUsed={() => setMarketView(null)}
      onOpenConversation={async (id) => { await loadConversations(); setActiveTab("direct"); openConversation(id); }}
      onOpenCommunity={(id) => { setActiveTab("community"); openCommunity(id); }} />
  </div>;

  return <div className="h-full min-h-0 bg-background">
    <div className="h-full min-h-0 md:grid md:grid-cols-[340px_minmax(0,1fr)] md:gap-0 md:border-x md:border-border">
      <section className={`${isOpen ? "hidden md:flex" : "flex"} flex-col h-full min-h-0 border-r border-border`}>
        <header className="px-4 pt-6 pb-3 space-y-4">
          <div className="flex items-center justify-between">
            <div><h1 className="text-2xl font-bold tracking-tight">Чаты</h1><p className="text-xs text-muted-foreground">Люди, команды и сообщества Cube</p></div>
            <div className="flex gap-1">
              <Button variant="ghost" size="icon" onClick={() => setPeopleOpen(true)} aria-label="Люди и контакты"><Users size={19} /></Button>
              <Button variant="ghost" size="icon" onClick={() => setPrivacyOpen(true)} aria-label="Приватность"><Shield size={19} /></Button>
              <Button variant="ghost" size="icon" onClick={() => setProfileOpen(true)} aria-label="Профиль"><Settings2 size={19} /></Button>
            </div>
          </div>
          <div className="relative"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder={activeTab === "community" ? "Поиск чатов и сообществ" : "Поиск переписок"} /></div>
          {tabsBar}
        </header>
        <div className="flex-1 min-h-0 overflow-y-auto px-2 pb-4">
          <div className="px-2 pb-2"><Button className="w-full" variant="secondary" onClick={() => activeTab === "direct" ? setPeopleOpen(true) : setCreateOpen(true)}>{activeTab === "direct" ? <UserRound size={16} /> : <Plus size={16} />}{activeTab === "direct" ? "Найти людей" : activeTab === "group" ? "Создать группу" : activeTab === "community" ? "Создать сообщество" : "Создать рабочую группу"}</Button></div>
          {filtered.map((conversation) => <button key={conversation.conversation_id} onClick={() => openConversation(conversation.conversation_id)} className={`w-full flex items-center gap-3 rounded-xl p-3 text-left transition-colors ${selectedId === conversation.conversation_id ? "bg-primary/10" : "hover:bg-secondary/50"}`}>
            <ChatAvatar path={conversation.type === "direct" ? conversation.other_avatar_url : conversation.avatar_url} name={conversationName(conversation)} fallbackClassName="bg-primary/10 text-primary" />
            <div className="flex-1 min-w-0"><div className="flex items-center gap-2"><p className="font-medium truncate flex-1">{conversationName(conversation)}</p>{conversation.last_message_created_at && <span className="text-[10px] text-muted-foreground">{new Date(conversation.last_message_created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })}</span>}</div><div className="flex items-center gap-2"><p className="text-xs text-muted-foreground truncate flex-1">{conversation.last_message_content || conversation.description || "Пока нет сообщений"}</p>{conversation.unread_count > 0 && <span className="min-w-5 h-5 px-1 rounded-full bg-primary text-primary-foreground text-[10px] flex items-center justify-center">{conversation.unread_count}</span>}</div></div>
          </button>)}
          {filtered.length === 0 && activeTab !== "community" && <div className="text-center px-6 py-14"><MessageCircle className="mx-auto mb-3 text-muted-foreground" /><p className="text-sm text-muted-foreground">{search ? "Ничего не найдено" : "Здесь появятся ваши переписки"}</p></div>}
          {activeTab === "community" && <div className="mt-4 px-2 space-y-2"><h2 className="text-sm font-semibold text-muted-foreground">Каталог сообществ</h2>{communities.filter((community) => !community.is_member).map((community) => <button type="button" key={community.conversation_id} data-testid="catalog-community" onClick={() => openCommunity(community.conversation_id)} className={`w-full rounded-xl border p-3 text-left transition-colors hover:bg-secondary/50 ${communityVisit === community.conversation_id ? "border-primary" : "border-border"}`}><span className="flex items-start gap-3"><ChatAvatar path={community.avatar_url} name={community.title} /><span className="min-w-0 flex-1"><span className="block font-medium">{community.title}</span><span className="block text-xs text-muted-foreground line-clamp-2">{community.description}</span><span className="mt-1 block text-[10px] text-muted-foreground">Подписчиков: {community.member_count} · {community.is_public ? "публичное" : community.request_status === "pending" ? "заявка на рассмотрении" : "закрытое"}</span></span></span></button>)}{communities.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Сообщества не найдены</p>}</div>}
        </div>
      </section>
      <section className={`${isOpen ? "block" : "hidden md:flex"} h-full min-h-0 min-w-0`}>
        {openCommunityId
          ? <CommunityView key={openCommunityId} conversationId={openCommunityId} userId={userId} onBack={closeOpen} onChanged={loadConversations} onLeft={closeOpen} />
          : selected
            ? <ConversationView conversation={selected} conversations={conversations} userId={userId} onBack={() => setSelectedId(null)} onChanged={loadConversations} onLeft={() => { setSelectedId(null); loadConversations(); }} onOpenCommunity={openCommunity} />
            : <div className="flex-1 flex flex-col items-center justify-center text-center p-8"><div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4"><MessageCircle className="text-primary" size={28} /></div><h2 className="font-semibold">Выберите переписку</h2><p className="text-sm text-muted-foreground mt-1">Сообщения и файлы доступны только участникам</p></div>}
      </section>
    </div>
    <ChatProfileSetup userId={userId} email={email} profile={profile} open={profileOpen} onSaved={(saved) => { setProfile(saved); setProfileOpen(false); loadConversations(); }} />
    <Dialog open={peopleOpen} onOpenChange={setPeopleOpen}><DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto"><DialogHeader><DialogTitle>Люди и контакты</DialogTitle></DialogHeader>{userId && <ChatPeople userId={userId} onOpenConversation={openCreated} />}</DialogContent></Dialog>
    <ChatPrivacySettings userId={userId} open={privacyOpen} onOpenChange={setPrivacyOpen} />
    {activeTab !== "direct" && activeTab !== "market" && <CreateConversationDialog open={createOpen} onOpenChange={setCreateOpen} userId={userId} type={activeTab} onCreated={openCreated} />}
  </div>;
}
