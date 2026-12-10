CREATE TABLE public.communities (
  conversation_id UUID PRIMARY KEY REFERENCES public.conversations(id) ON DELETE CASCADE,
  cover_url TEXT,
  category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.communities TO authenticated;
GRANT ALL ON public.communities TO service_role;
ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public communities and members read metadata" ON public.communities FOR SELECT TO authenticated USING (public.can_read_conversation(conversation_id, (select auth.uid())));
CREATE POLICY "Owners create community metadata" ON public.communities FOR INSERT TO authenticated WITH CHECK (public.conversation_role(conversation_id, (select auth.uid())) = 'owner');
CREATE POLICY "Community managers update metadata" ON public.communities FOR UPDATE TO authenticated USING (public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin')) WITH CHECK (public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin'));
CREATE TRIGGER communities_touch BEFORE UPDATE ON public.communities FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.workgroups (
  conversation_id UUID PRIMARY KEY REFERENCES public.conversations(id) ON DELETE CASCADE,
  project_goal TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.workgroups TO authenticated;
GRANT ALL ON public.workgroups TO service_role;
ALTER TABLE public.workgroups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Workgroup members read metadata" ON public.workgroups FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, (select auth.uid())));
CREATE POLICY "Workgroup owners create metadata" ON public.workgroups FOR INSERT TO authenticated WITH CHECK (public.conversation_role(conversation_id, (select auth.uid())) = 'owner');
CREATE POLICY "Workgroup managers update metadata" ON public.workgroups FOR UPDATE TO authenticated USING (public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin')) WITH CHECK (public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin'));
CREATE TRIGGER workgroups_touch BEFORE UPDATE ON public.workgroups FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.conversation_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  expires_at TIMESTAMPTZ,
  max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
  use_count INTEGER NOT NULL DEFAULT 0,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversation_invites TO authenticated;
GRANT ALL ON public.conversation_invites TO service_role;
ALTER TABLE public.conversation_invites ENABLE ROW LEVEL SECURITY;
CREATE INDEX conversation_invites_conversation_idx ON public.conversation_invites (conversation_id, created_at DESC);
CREATE INDEX conversation_invites_creator_idx ON public.conversation_invites (created_by);
CREATE POLICY "Managers read conversation invites" ON public.conversation_invites FOR SELECT TO authenticated USING (public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin'));

CREATE TABLE public.community_join_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  UNIQUE (conversation_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_join_requests TO authenticated;
GRANT ALL ON public.community_join_requests TO service_role;
ALTER TABLE public.community_join_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_join_requests_community_idx ON public.community_join_requests (conversation_id, status, created_at DESC);
CREATE INDEX community_join_requests_user_idx ON public.community_join_requests (user_id, created_at DESC);
CREATE POLICY "Applicants and managers read join requests" ON public.community_join_requests FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin', 'moderator'));

CREATE TABLE public.shared_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  result_type TEXT NOT NULL CHECK (result_type IN ('habit', 'discipline', 'finance', 'goal', 'english', 'task', 'achievement')),
  title TEXT NOT NULL,
  result_date DATE NOT NULL DEFAULT CURRENT_DATE,
  data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_path TEXT NOT NULL DEFAULT '/',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shared_results TO authenticated;
GRANT ALL ON public.shared_results TO service_role;
ALTER TABLE public.shared_results ENABLE ROW LEVEL SECURITY;
CREATE INDEX shared_results_owner_idx ON public.shared_results (owner_id, created_at DESC);

ALTER TABLE public.messages ADD COLUMN shared_result_id UUID REFERENCES public.shared_results(id) ON DELETE SET NULL;
CREATE INDEX messages_shared_result_idx ON public.messages (shared_result_id) WHERE shared_result_id IS NOT NULL;

CREATE POLICY "Owners create result cards" ON public.shared_results FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners and recipients read result cards" ON public.shared_results FOR SELECT TO authenticated USING (owner_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.messages m WHERE m.shared_result_id = id AND public.can_read_conversation(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Owners update result cards" ON public.shared_results FOR UPDATE TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners delete result cards" ON public.shared_results FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

CREATE TABLE public.chat_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'reviewing', 'resolved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (reported_user_id IS NOT NULL OR message_id IS NOT NULL)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_reports TO authenticated;
GRANT ALL ON public.chat_reports TO service_role;
ALTER TABLE public.chat_reports ENABLE ROW LEVEL SECURITY;
CREATE INDEX chat_reports_reporter_idx ON public.chat_reports (reporter_id, created_at DESC);
CREATE INDEX chat_reports_reported_user_idx ON public.chat_reports (reported_user_id);
CREATE INDEX chat_reports_message_idx ON public.chat_reports (message_id);
CREATE POLICY "Users read own reports" ON public.chat_reports FOR SELECT TO authenticated USING (reporter_id = (select auth.uid()));
CREATE POLICY "Users submit reports" ON public.chat_reports FOR INSERT TO authenticated WITH CHECK (reporter_id = (select auth.uid()) AND (message_id IS NULL OR EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.can_read_conversation(m.conversation_id, (select auth.uid())))));

CREATE TABLE public.community_moderation (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_moderation TO authenticated;
GRANT ALL ON public.community_moderation TO service_role;
ALTER TABLE public.community_moderation ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_moderation_conversation_idx ON public.community_moderation (conversation_id, created_at DESC);
CREATE INDEX community_moderation_actor_idx ON public.community_moderation (actor_id);
CREATE POLICY "Managers read moderation history" ON public.community_moderation FOR SELECT TO authenticated USING (public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin', 'moderator'));
CREATE POLICY "Managers record moderation actions" ON public.community_moderation FOR INSERT TO authenticated WITH CHECK (actor_id = (select auth.uid()) AND public.conversation_role(conversation_id, (select auth.uid())) IN ('owner', 'admin', 'moderator'));

CREATE INDEX conversations_created_by_idx ON public.conversations (created_by);
CREATE INDEX messages_forwarded_from_idx ON public.messages (forwarded_from_message_id) WHERE forwarded_from_message_id IS NOT NULL;
CREATE INDEX chat_notifications_conversation_idx ON public.chat_notifications (conversation_id);
CREATE INDEX chat_notifications_message_idx ON public.chat_notifications (message_id);

CREATE OR REPLACE FUNCTION public.get_cube_profiles(_ids UUID[])
RETURNS TABLE (id UUID, username TEXT, full_name TEXT, bio TEXT, avatar_url TEXT, last_seen_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN QUERY
  SELECT p.id, p.username, p.full_name, p.bio,
    CASE WHEN s.avatar_visibility = 'everyone' OR (s.avatar_visibility = 'contacts' AND c.contact_id IS NOT NULL) OR p.id = _uid THEN p.avatar_url ELSE NULL END,
    CASE WHEN s.show_online AND (s.activity_visibility = 'everyone' OR (s.activity_visibility = 'contacts' AND c.contact_id IS NOT NULL) OR p.id = _uid) THEN p.last_seen_at ELSE NULL END
  FROM public.profiles p
  JOIN public.user_privacy_settings s ON s.user_id = p.id
  LEFT JOIN public.contacts c ON c.user_id = _uid AND c.contact_id = p.id
  WHERE p.id = ANY(_ids) AND (p.id = _uid OR c.contact_id IS NOT NULL OR EXISTS (
    SELECT 1 FROM public.conversation_members mine JOIN public.conversation_members theirs ON theirs.conversation_id = mine.conversation_id
    WHERE mine.user_id = _uid AND theirs.user_id = p.id
  ));
END;
$function$;
REVOKE ALL ON FUNCTION public.get_cube_profiles(UUID[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_cube_profiles(UUID[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.list_cube_conversations()
RETURNS TABLE (
  conversation_id UUID, type TEXT, title TEXT, description TEXT, avatar_url TEXT, is_public BOOLEAN,
  role TEXT, last_read_at TIMESTAMPTZ, other_user_id UUID, other_username TEXT, other_full_name TEXT,
  other_avatar_url TEXT, last_message_id UUID, last_message_content TEXT, last_message_type TEXT,
  last_message_created_at TIMESTAMPTZ, last_message_sender_id UUID, unread_count BIGINT
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN QUERY
  SELECT c.id, c.type, c.title, c.description, c.avatar_url, c.is_public, mine.role, mine.last_read_at,
    other.user_id, p.username, p.full_name, p.avatar_url,
    lm.id, lm.content, lm.message_type, lm.created_at, lm.sender_id,
    (SELECT count(*) FROM public.messages um WHERE um.conversation_id = c.id AND um.sender_id <> _uid AND um.deleted_at IS NULL AND (mine.last_read_at IS NULL OR um.created_at > mine.last_read_at)) AS unread_count
  FROM public.conversation_members mine
  JOIN public.conversations c ON c.id = mine.conversation_id
  LEFT JOIN LATERAL (SELECT m.user_id FROM public.conversation_members m WHERE m.conversation_id = c.id AND m.user_id <> _uid LIMIT 1) other ON c.type = 'direct'
  LEFT JOIN public.profiles p ON p.id = other.user_id
  LEFT JOIN LATERAL (SELECT m.id, m.content, m.message_type, m.created_at, m.sender_id FROM public.messages m WHERE m.conversation_id = c.id AND m.deleted_at IS NULL ORDER BY m.created_at DESC LIMIT 1) lm ON true
  WHERE mine.user_id = _uid
  ORDER BY c.last_message_at DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.list_cube_conversations() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_cube_conversations() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_conversation_invite(_conversation_id UUID, _expires_at TIMESTAMPTZ DEFAULT NULL, _max_uses INTEGER DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _token UUID; _permission TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT invite_permission INTO _permission FROM public.conversations WHERE id = _conversation_id AND type IN ('group', 'community', 'workgroup');
  IF _permission IS NULL OR NOT public.is_conversation_member(_conversation_id, _uid) OR (public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin') AND _permission <> 'members') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _expires_at IS NOT NULL AND _expires_at <= now() THEN RAISE EXCEPTION 'Invalid expiration'; END IF;
  INSERT INTO public.conversation_invites (conversation_id, created_by, expires_at, max_uses) VALUES (_conversation_id, _uid, _expires_at, _max_uses) RETURNING token INTO _token;
  RETURN _token;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_conversation_invite(UUID, TIMESTAMPTZ, INTEGER) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_conversation_invite(UUID, TIMESTAMPTZ, INTEGER) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.join_conversation_invite(_token UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _invite public.conversation_invites%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _invite FROM public.conversation_invites WHERE token = _token AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > now()) AND (max_uses IS NULL OR use_count < max_uses) FOR UPDATE;
  IF _invite.id IS NULL THEN RAISE EXCEPTION 'Invite invalid or expired'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = _uid AND blocked_id = _invite.created_by) OR (blocker_id = _invite.created_by AND blocked_id = _uid)) THEN RAISE EXCEPTION 'Invite unavailable'; END IF;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_invite.conversation_id, _uid, 'member') ON CONFLICT DO NOTHING;
  UPDATE public.conversation_invites SET use_count = use_count + 1 WHERE id = _invite.id;
  RETURN _invite.conversation_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.join_conversation_invite(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_conversation_invite(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.join_public_community(_conversation_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community' AND is_public) THEN RAISE EXCEPTION 'Community unavailable'; END IF;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_conversation_id, _uid, 'member') ON CONFLICT DO NOTHING;
END;
$function$;
REVOKE ALL ON FUNCTION public.join_public_community(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.join_public_community(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.request_community_join(_conversation_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _id UUID;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN RAISE EXCEPTION 'Community unavailable'; END IF;
  INSERT INTO public.community_join_requests (conversation_id, user_id) VALUES (_conversation_id, _uid)
  ON CONFLICT (conversation_id, user_id) DO UPDATE SET status = 'pending', responded_at = NULL RETURNING id INTO _id;
  RETURN _id;
END;
$function$;
REVOKE ALL ON FUNCTION public.request_community_join(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.request_community_join(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.respond_community_join(_request_id UUID, _accept BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _request public.community_join_requests%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _request FROM public.community_join_requests WHERE id = _request_id AND status = 'pending';
  IF _request.id IS NULL OR public.conversation_role(_request.conversation_id, _uid) NOT IN ('owner', 'admin', 'moderator') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.community_join_requests SET status = CASE WHEN _accept THEN 'accepted' ELSE 'declined' END, responded_at = now() WHERE id = _request_id;
  IF _accept THEN INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_request.conversation_id, _request.user_id, 'member') ON CONFLICT DO NOTHING; END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.respond_community_join(UUID, BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.respond_community_join(UUID, BOOLEAN) TO authenticated, service_role;
