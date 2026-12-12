import { useCallback, useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ChatAvatar } from "./ChatAvatar";
import { displayName } from "@/lib/chat/utils";
import { toast } from "sonner";

interface JoinRequest { id: string; user_id: string; username: string | null; full_name: string | null; avatar_url: string | null; created_at: string }

export function CommunityJoinRequests({ conversationId, onChanged }: { conversationId: string; onChanged: () => void }) {
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("list_community_join_requests", { _conversation_id: conversationId });
    if (!error) setRequests((data || []) as JoinRequest[]);
  }, [conversationId]);
  useEffect(() => { load(); }, [load]);
  const respond = async (id: string, accept: boolean) => {
    const { error } = await supabase.rpc("respond_community_join", { _request_id: id, _accept: accept });
    if (error) toast.error(error.message); else { load(); onChanged(); }
  };
  if (!requests.length) return null;
  return <div className="space-y-2"><p className="text-sm font-medium">Заявки на вступление · {requests.length}</p>{requests.map((request) => <div key={request.id} className="flex items-center gap-2 rounded-lg border border-border p-2"><ChatAvatar path={request.avatar_url} name={displayName(request.username, request.full_name)} className="h-8 w-8" /><div className="flex-1 min-w-0"><p className="text-sm truncate">{displayName(request.username, request.full_name)}</p><p className="text-xs text-muted-foreground">@{request.username}</p></div><Button size="icon" variant="ghost" onClick={() => respond(request.id, true)} aria-label="Принять заявку"><Check size={17} /></Button><Button size="icon" variant="ghost" onClick={() => respond(request.id, false)} aria-label="Отклонить заявку"><X size={17} /></Button></div>)}</div>;
}
