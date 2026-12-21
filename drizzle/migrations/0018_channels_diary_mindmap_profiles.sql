-- ===== Diary =====
ALTER TABLE public.diary_entries
  ADD COLUMN title TEXT NOT NULL DEFAULT '',
  ADD COLUMN gratitude TEXT NOT NULL DEFAULT '',
  ADD COLUMN day_summary TEXT NOT NULL DEFAULT '',
  ADD COLUMN lessons TEXT NOT NULL DEFAULT '',
  ADD COLUMN photos TEXT[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT diary_entries_title_length CHECK (char_length(title) <= 200),
  ADD CONSTRAINT diary_entries_photos_limit CHECK (cardinality(photos) <= 12);

CREATE POLICY "Diary owners read photos" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'diary-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Diary owners upload photos" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'diary-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Diary owners delete photos" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'diary-photos' AND (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Mind map =====
ALTER TABLE public.mind_map_nodes ADD COLUMN collapsed BOOLEAN NOT NULL DEFAULT false;

-- ===== Privacy =====
ALTER TABLE public.user_privacy_settings
  ADD COLUMN cover_visibility TEXT NOT NULL DEFAULT 'everyone' CHECK (cover_visibility IN ('everyone', 'contacts', 'nobody')),
  ADD COLUMN communities_visibility TEXT NOT NULL DEFAULT 'contacts' CHECK (communities_visibility IN ('everyone', 'contacts', 'nobody'));

-- ===== Members, communities, messages =====
ALTER TABLE public.conversation_members DROP CONSTRAINT conversation_members_role_check;
ALTER TABLE public.conversation_members ADD CONSTRAINT conversation_members_role_check CHECK (role IN ('owner', 'admin', 'moderator', 'editor', 'member'));
ALTER TABLE public.conversation_members ADD COLUMN muted BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.communities ADD COLUMN username TEXT CHECK (username IS NULL OR username ~ '^[a-z0-9_]{3,32}$');
CREATE UNIQUE INDEX communities_username_key ON public.communities (username) WHERE username IS NOT NULL;
ALTER TABLE public.messages ADD COLUMN edited_at TIMESTAMPTZ;

-- ===== Staff permissions =====
CREATE TABLE public.community_permissions (
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  can_post BOOLEAN NOT NULL DEFAULT false,
  can_edit_own BOOLEAN NOT NULL DEFAULT false,
  can_edit_others BOOLEAN NOT NULL DEFAULT false,
  can_delete BOOLEAN NOT NULL DEFAULT false,
  can_pin BOOLEAN NOT NULL DEFAULT false,
  can_manage_subscribers BOOLEAN NOT NULL DEFAULT false,
  can_manage_appearance BOOLEAN NOT NULL DEFAULT false,
  granted_by UUID NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);
GRANT SELECT ON public.community_permissions TO authenticated;
GRANT ALL ON public.community_permissions TO service_role;
ALTER TABLE public.community_permissions ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_permissions_user_idx ON public.community_permissions (user_id);
CREATE POLICY "Staff and owner read permissions" ON public.community_permissions FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.conversation_role(conversation_id, (select auth.uid())) = 'owner');

CREATE OR REPLACE FUNCTION public.community_can(_conversation_id UUID, _user_id UUID, _permission TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _role TEXT; _p public.community_permissions%ROWTYPE;
BEGIN
  IF _user_id IS NULL THEN RETURN false; END IF;
  _role := public.conversation_role(_conversation_id, _user_id);
  IF _role = 'owner' THEN RETURN true; END IF;
  IF _role NOT IN ('admin', 'editor') THEN RETURN false; END IF;
  SELECT * INTO _p FROM public.community_permissions WHERE conversation_id = _conversation_id AND user_id = _user_id;
  IF NOT FOUND THEN RETURN false; END IF;
  RETURN CASE _permission
    WHEN 'post' THEN _p.can_post
    WHEN 'edit_own' THEN _p.can_edit_own
    WHEN 'edit_others' THEN _p.can_edit_others
    WHEN 'delete' THEN _p.can_delete
    WHEN 'pin' THEN _p.can_pin
    WHEN 'subscribers' THEN _p.can_manage_subscribers
    WHEN 'appearance' THEN _p.can_manage_appearance
    ELSE false END;
END;
$function$;
REVOKE ALL ON FUNCTION public.community_can(UUID, UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.community_can(UUID, UUID, TEXT) TO authenticated, service_role;

-- ===== Journal helper (server-side only) =====
CREATE OR REPLACE FUNCTION public.log_community_action(_conversation_id UUID, _action TEXT, _target UUID DEFAULT NULL, _message UUID DEFAULT NULL, _reason TEXT DEFAULT '')
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  INSERT INTO public.community_moderation (conversation_id, actor_id, target_user_id, message_id, action, reason)
  VALUES (_conversation_id, auth.uid(), _target, _message, _action, left(coalesce(_reason, ''), 300));
END;
$function$;
REVOKE ALL ON FUNCTION public.log_community_action(UUID, TEXT, UUID, UUID, TEXT) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.log_community_action(UUID, TEXT, UUID, UUID, TEXT) TO service_role;
DROP POLICY "Managers record moderation actions" ON public.community_moderation;

-- ===== Realtime doorbell =====
CREATE OR REPLACE FUNCTION public.ring_community(_conversation_id UUID, _message_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  PERFORM realtime.send(jsonb_build_object('message_id', _message_id), 'post_changed', 'community:' || _conversation_id::text, true);
EXCEPTION WHEN OTHERS THEN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.ring_community(UUID, UUID) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ring_community(UUID, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.can_access_community_topic(_topic TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _id TEXT := substring(_topic from '^community:([0-9a-fA-F-]{36})$');
BEGIN
  IF _id IS NULL OR _user_id IS NULL THEN RETURN false; END IF;
  RETURN public.can_read_conversation(_id::uuid, _user_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.can_access_community_topic(TEXT, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_access_community_topic(TEXT, UUID) TO authenticated, service_role;
CREATE POLICY "Community readers receive post updates" ON realtime.messages FOR SELECT TO authenticated
  USING (public.can_access_community_topic(realtime.topic(), (select auth.uid())));

-- ===== Posting rule =====
CREATE OR REPLACE FUNCTION public.can_send_cube_message(_conversation_id UUID, _sender_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _type TEXT; _other UUID;
BEGIN
  IF NOT public.is_conversation_member(_conversation_id, _sender_id) THEN RETURN false; END IF;
  SELECT type INTO _type FROM public.conversations WHERE id = _conversation_id;
  IF _type = 'direct' THEN
    SELECT user_id INTO _other FROM public.conversation_members WHERE conversation_id = _conversation_id AND user_id <> _sender_id LIMIT 1;
    RETURN public.can_message_cube_user(_sender_id, _other);
  END IF;
  IF _type = 'community' THEN RETURN public.community_can(_conversation_id, _sender_id, 'post'); END IF;
  RETURN true;
END;
$function$;

-- ===== Drafts =====
CREATE TABLE public.community_post_drafts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '' CHECK (char_length(content) <= 10000),
  poll_question TEXT,
  poll_options TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_post_drafts TO authenticated;
GRANT ALL ON public.community_post_drafts TO service_role;
ALTER TABLE public.community_post_drafts ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_post_drafts_author_idx ON public.community_post_drafts (author_id, conversation_id, updated_at DESC);
CREATE INDEX community_post_drafts_conversation_idx ON public.community_post_drafts (conversation_id);
CREATE POLICY "Authors read own drafts" ON public.community_post_drafts FOR SELECT TO authenticated
  USING (author_id = (select auth.uid()));
CREATE POLICY "Publishers create drafts" ON public.community_post_drafts FOR INSERT TO authenticated
  WITH CHECK (author_id = (select auth.uid()) AND public.community_can(conversation_id, (select auth.uid()), 'post'));
CREATE POLICY "Authors update own drafts" ON public.community_post_drafts FOR UPDATE TO authenticated
  USING (author_id = (select auth.uid()))
  WITH CHECK (author_id = (select auth.uid()) AND public.community_can(conversation_id, (select auth.uid()), 'post'));
CREATE POLICY "Authors delete own drafts" ON public.community_post_drafts FOR DELETE TO authenticated
  USING (author_id = (select auth.uid()));
CREATE TRIGGER community_post_drafts_touch BEFORE UPDATE ON public.community_post_drafts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- ===== Polls and views: reached only through functions =====
CREATE TABLE public.post_polls (
  message_id UUID PRIMARY KEY REFERENCES public.messages(id) ON DELETE CASCADE,
  question TEXT NOT NULL CHECK (char_length(question) BETWEEN 1 AND 300)
);
GRANT ALL ON public.post_polls TO service_role;
ALTER TABLE public.post_polls ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.post_poll_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES public.post_polls(message_id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  label TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 120)
);
GRANT ALL ON public.post_poll_options TO service_role;
ALTER TABLE public.post_poll_options ENABLE ROW LEVEL SECURITY;
CREATE INDEX post_poll_options_message_idx ON public.post_poll_options (message_id, position);

CREATE TABLE public.post_poll_votes (
  message_id UUID NOT NULL REFERENCES public.post_polls(message_id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  option_id UUID NOT NULL REFERENCES public.post_poll_options(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);
GRANT ALL ON public.post_poll_votes TO service_role;
ALTER TABLE public.post_poll_votes ENABLE ROW LEVEL SECURITY;
CREATE INDEX post_poll_votes_option_idx ON public.post_poll_votes (option_id);
CREATE INDEX post_poll_votes_user_idx ON public.post_poll_votes (user_id);

CREATE TABLE public.post_views (
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id)
);
GRANT ALL ON public.post_views TO service_role;
ALTER TABLE public.post_views ENABLE ROW LEVEL SECURITY;
CREATE INDEX post_views_user_idx ON public.post_views (user_id);

-- ===== Community info =====
CREATE OR REPLACE FUNCTION public.get_community(_conversation_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _result JSONB;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT jsonb_build_object(
    'conversation_id', c.id, 'title', c.title, 'description', c.description, 'avatar_url', c.avatar_url,
    'is_public', c.is_public, 'created_at', c.created_at, 'username', k.username, 'cover_url', k.cover_url,
    'subscribers', (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id = c.id),
    'role', me.role, 'muted', coalesce(me.muted, false),
    'permissions', (SELECT to_jsonb(p) - 'conversation_id' - 'user_id' - 'granted_by' - 'updated_at' FROM public.community_permissions p WHERE p.conversation_id = c.id AND p.user_id = _uid),
    'request_status', (SELECT r.status FROM public.community_join_requests r WHERE r.conversation_id = c.id AND r.user_id = _uid))
  INTO _result
  FROM public.conversations c
  LEFT JOIN public.communities k ON k.conversation_id = c.id
  LEFT JOIN public.conversation_members me ON me.conversation_id = c.id AND me.user_id = _uid
  WHERE c.id = _conversation_id AND c.type = 'community';
  RETURN _result;
END;
$function$;
REVOKE ALL ON FUNCTION public.get_community(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_community(UUID) TO authenticated, service_role;

-- ===== Staff appointment: owner only =====
CREATE OR REPLACE FUNCTION public.set_community_staff(_conversation_id UUID, _target_id UUID, _role TEXT, _permissions JSONB DEFAULT '{}'::jsonb)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _target_role TEXT; _p JSONB := coalesce(_permissions, '{}'::jsonb);
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN RAISE EXCEPTION 'Community unavailable'; END IF;
  IF public.conversation_role(_conversation_id, _uid) <> 'owner' THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _role NOT IN ('admin', 'editor', 'member') THEN RAISE EXCEPTION 'Invalid role'; END IF;
  _target_role := public.conversation_role(_conversation_id, _target_id);
  IF _target_id = _uid OR _target_role = '' OR _target_role = 'owner' THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.conversation_members SET role = _role WHERE conversation_id = _conversation_id AND user_id = _target_id;
  IF _role = 'member' THEN
    DELETE FROM public.community_permissions WHERE conversation_id = _conversation_id AND user_id = _target_id;
  ELSE
    INSERT INTO public.community_permissions (conversation_id, user_id, can_post, can_edit_own, can_edit_others, can_delete, can_pin, can_manage_subscribers, can_manage_appearance, granted_by, updated_at)
    VALUES (_conversation_id, _target_id,
      coalesce((_p->>'can_post')::boolean, false), coalesce((_p->>'can_edit_own')::boolean, false), coalesce((_p->>'can_edit_others')::boolean, false),
      coalesce((_p->>'can_delete')::boolean, false), coalesce((_p->>'can_pin')::boolean, false),
      coalesce((_p->>'can_manage_subscribers')::boolean, false), coalesce((_p->>'can_manage_appearance')::boolean, false), _uid, now())
    ON CONFLICT (conversation_id, user_id) DO UPDATE SET
      can_post = EXCLUDED.can_post, can_edit_own = EXCLUDED.can_edit_own, can_edit_others = EXCLUDED.can_edit_others,
      can_delete = EXCLUDED.can_delete, can_pin = EXCLUDED.can_pin, can_manage_subscribers = EXCLUDED.can_manage_subscribers,
      can_manage_appearance = EXCLUDED.can_manage_appearance, granted_by = EXCLUDED.granted_by, updated_at = now();
  END IF;
  PERFORM public.log_community_action(_conversation_id, 'staff_updated', _target_id, NULL, _role);
END;
$function$;
REVOKE ALL ON FUNCTION public.set_community_staff(UUID, UUID, TEXT, JSONB) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_community_staff(UUID, UUID, TEXT, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_conversation_member_role(_conversation_id UUID, _target_id UUID, _role TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _actor_role TEXT; _target_role TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN
    PERFORM public.set_community_staff(_conversation_id, _target_id, _role, '{}'::jsonb);
    RETURN;
  END IF;
  IF _role NOT IN ('admin', 'moderator', 'member') THEN RAISE EXCEPTION 'Invalid role'; END IF;
  _actor_role := public.conversation_role(_conversation_id, _uid); _target_role := public.conversation_role(_conversation_id, _target_id);
  IF _actor_role NOT IN ('owner', 'admin') OR _target_role = '' OR _target_role = 'owner' OR (_actor_role = 'admin' AND _target_role = 'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _actor_role = 'admin' AND _role = 'admin' THEN RAISE EXCEPTION 'Only owner can appoint administrators'; END IF;
  UPDATE public.conversation_members SET role = _role WHERE conversation_id = _conversation_id AND user_id = _target_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.clear_community_permissions()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
BEGIN
  DELETE FROM public.community_permissions WHERE conversation_id = OLD.conversation_id AND user_id = OLD.user_id;
  RETURN OLD;
END;
$function$;
REVOKE ALL ON FUNCTION public.clear_community_permissions() FROM public, anon, authenticated;
CREATE TRIGGER clear_community_permissions AFTER DELETE ON public.conversation_members FOR EACH ROW EXECUTE FUNCTION public.clear_community_permissions();

-- ===== Publishing =====
CREATE OR REPLACE FUNCTION public.publish_community_post(_conversation_id UUID, _content TEXT, _client_id UUID DEFAULT NULL, _poll_question TEXT DEFAULT NULL, _poll_options TEXT[] DEFAULT NULL, _draft_id UUID DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _id UUID; _cid UUID := coalesce(_client_id, gen_random_uuid()); _options TEXT[]; _opt TEXT; _i INTEGER := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN RAISE EXCEPTION 'Community unavailable'; END IF;
  IF NOT public.community_can(_conversation_id, _uid, 'post') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF char_length(coalesce(_content, '')) > 10000 THEN RAISE EXCEPTION 'Post is too long'; END IF;
  SELECT id INTO _id FROM public.messages WHERE sender_id = _uid AND client_id = _cid;
  IF _id IS NOT NULL THEN RETURN _id; END IF;
  IF _poll_question IS NOT NULL THEN
    _options := ARRAY(SELECT trim(t.o) FROM unnest(coalesce(_poll_options, '{}'::text[])) WITH ORDINALITY AS t(o, n) WHERE trim(t.o) <> '' ORDER BY t.n);
    IF char_length(trim(_poll_question)) NOT BETWEEN 1 AND 300 OR cardinality(_options) NOT BETWEEN 2 AND 8 THEN RAISE EXCEPTION 'Invalid poll'; END IF;
  END IF;
  INSERT INTO public.messages (client_id, conversation_id, sender_id, content, message_type)
  VALUES (_cid, _conversation_id, _uid, coalesce(_content, ''), 'post') RETURNING id INTO _id;
  IF _poll_question IS NOT NULL THEN
    INSERT INTO public.post_polls (message_id, question) VALUES (_id, trim(_poll_question));
    FOREACH _opt IN ARRAY _options LOOP
      _i := _i + 1;
      INSERT INTO public.post_poll_options (message_id, position, label) VALUES (_id, _i, left(_opt, 120));
    END LOOP;
  END IF;
  IF _draft_id IS NOT NULL THEN DELETE FROM public.community_post_drafts WHERE id = _draft_id AND author_id = _uid; END IF;
  PERFORM public.log_community_action(_conversation_id, 'post_published', NULL, _id);
  RETURN _id;
END;
$function$;
REVOKE ALL ON FUNCTION public.publish_community_post(UUID, TEXT, UUID, TEXT, TEXT[], UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.publish_community_post(UUID, TEXT, UUID, TEXT, TEXT[], UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.edit_community_post(_message_id UUID, _content TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _m public.messages%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT m.* INTO _m FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id AND c.type = 'community' WHERE m.id = _message_id AND m.deleted_at IS NULL;
  IF _m.id IS NULL THEN RAISE EXCEPTION 'Post not found'; END IF;
  IF NOT public.community_can(_m.conversation_id, _uid, CASE WHEN _m.sender_id = _uid THEN 'edit_own' ELSE 'edit_others' END) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF char_length(coalesce(_content, '')) > 10000 THEN RAISE EXCEPTION 'Post is too long'; END IF;
  UPDATE public.messages SET content = coalesce(_content, ''), edited_at = now() WHERE id = _message_id;
  PERFORM public.log_community_action(_m.conversation_id, 'post_edited', _m.sender_id, _message_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.edit_community_post(UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.edit_community_post(UUID, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_cube_message(_message_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _message public.messages%ROWTYPE; _role TEXT; _type TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _message FROM public.messages WHERE id = _message_id AND deleted_at IS NULL;
  IF _message.id IS NULL THEN RAISE EXCEPTION 'Message not found'; END IF;
  SELECT type INTO _type FROM public.conversations WHERE id = _message.conversation_id;
  IF _type = 'community' THEN
    IF NOT public.community_can(_message.conversation_id, _uid, 'delete') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  ELSE
    _role := public.conversation_role(_message.conversation_id, _uid);
    IF _message.sender_id <> _uid AND _role NOT IN ('owner', 'admin', 'moderator') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  END IF;
  UPDATE public.messages SET deleted_at = now(), content = '', is_pinned = false WHERE id = _message_id;
  IF _type = 'community' THEN PERFORM public.log_community_action(_message.conversation_id, 'post_deleted', _message.sender_id, _message_id); END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.toggle_cube_message_pin(_message_id UUID, _pinned BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _conversation_id UUID; _type TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT m.conversation_id, c.type INTO _conversation_id, _type FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id WHERE m.id = _message_id AND m.deleted_at IS NULL;
  IF _conversation_id IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _type = 'community' THEN
    IF NOT public.community_can(_conversation_id, _uid, 'pin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  ELSIF public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin', 'moderator') THEN RAISE EXCEPTION 'Not allowed';
  END IF;
  UPDATE public.messages SET is_pinned = _pinned WHERE id = _message_id;
  IF _type = 'community' THEN PERFORM public.log_community_action(_conversation_id, CASE WHEN _pinned THEN 'post_pinned' ELSE 'post_unpinned' END, NULL, _message_id); END IF;
END;
$function$;

-- ===== Reactions: one per reader on a post =====
CREATE OR REPLACE FUNCTION public.enforce_community_reaction()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _type TEXT; _deleted TIMESTAMPTZ;
BEGIN
  SELECT c.type, m.deleted_at INTO _type, _deleted FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id WHERE m.id = NEW.message_id;
  IF _deleted IS NOT NULL THEN RAISE EXCEPTION 'Message unavailable'; END IF;
  IF _type = 'community' THEN
    IF NEW.emoji NOT IN ('❤️', '🔥', '👍', '👏', '💯', '😍') THEN RAISE EXCEPTION 'Reaction not allowed'; END IF;
    DELETE FROM public.message_reactions WHERE message_id = NEW.message_id AND user_id = NEW.user_id AND emoji <> NEW.emoji;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.enforce_community_reaction() FROM public, anon, authenticated;
CREATE TRIGGER enforce_community_reaction BEFORE INSERT ON public.message_reactions FOR EACH ROW EXECUTE FUNCTION public.enforce_community_reaction();

CREATE OR REPLACE FUNCTION public.ring_community_reaction()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _message UUID; _cid UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN _message := OLD.message_id; ELSE _message := NEW.message_id; END IF;
  SELECT m.conversation_id INTO _cid FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id WHERE m.id = _message AND c.type = 'community';
  IF _cid IS NOT NULL THEN PERFORM public.ring_community(_cid, _message); END IF;
  RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.ring_community_reaction() FROM public, anon, authenticated;
CREATE TRIGGER ring_community_reaction AFTER INSERT OR DELETE ON public.message_reactions FOR EACH ROW EXECUTE FUNCTION public.ring_community_reaction();

-- ===== Views, polls, stats =====
CREATE OR REPLACE FUNCTION public.record_post_views(_message_ids UUID[])
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF cardinality(coalesce(_message_ids, '{}'::uuid[])) > 100 THEN RAISE EXCEPTION 'Too many posts'; END IF;
  INSERT INTO public.post_views (message_id, user_id)
  SELECT m.id, _uid FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id AND c.type = 'community'
  WHERE m.id = ANY(_message_ids) AND m.deleted_at IS NULL AND public.can_read_conversation(m.conversation_id, _uid)
  ON CONFLICT DO NOTHING;
END;
$function$;
REVOKE ALL ON FUNCTION public.record_post_views(UUID[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.record_post_views(UUID[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.community_post_stats(_message_ids UUID[])
RETURNS TABLE (post_id UUID, views BIGINT, poll JSONB)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN QUERY
  SELECT m.id,
    (SELECT count(*) FROM public.post_views v WHERE v.message_id = m.id),
    (SELECT jsonb_build_object('question', p.question,
        'my_option', (SELECT pv.option_id FROM public.post_poll_votes pv WHERE pv.message_id = m.id AND pv.user_id = _uid),
        'options', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'votes', (SELECT count(*) FROM public.post_poll_votes pv WHERE pv.option_id = o.id)) ORDER BY o.position), '[]'::jsonb) FROM public.post_poll_options o WHERE o.message_id = m.id))
      FROM public.post_polls p WHERE p.message_id = m.id)
  FROM public.messages m
  WHERE m.id = ANY(_message_ids) AND m.deleted_at IS NULL AND public.can_read_conversation(m.conversation_id, _uid);
END;
$function$;
REVOKE ALL ON FUNCTION public.community_post_stats(UUID[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.community_post_stats(UUID[]) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.vote_community_poll(_option_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _message UUID; _cid UUID;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT o.message_id, m.conversation_id INTO _message, _cid FROM public.post_poll_options o JOIN public.messages m ON m.id = o.message_id WHERE o.id = _option_id AND m.deleted_at IS NULL;
  IF _message IS NULL OR NOT public.is_conversation_member(_cid, _uid) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF EXISTS (SELECT 1 FROM public.post_poll_votes v WHERE v.message_id = _message AND v.user_id = _uid AND v.option_id = _option_id) THEN
    DELETE FROM public.post_poll_votes v WHERE v.message_id = _message AND v.user_id = _uid;
  ELSE
    DELETE FROM public.post_poll_votes v WHERE v.message_id = _message AND v.user_id = _uid;
    INSERT INTO public.post_poll_votes (message_id, user_id, option_id) VALUES (_message, _uid, _option_id);
  END IF;
  PERFORM public.ring_community(_cid, _message);
END;
$function$;
REVOKE ALL ON FUNCTION public.vote_community_poll(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.vote_community_poll(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.community_stats(_conversation_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.conversation_role(_conversation_id, _uid) <> 'owner' OR NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN jsonb_build_object(
    'subscribers', (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id = _conversation_id),
    'new_subscribers_30d', (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id = _conversation_id AND m.joined_at > now() - interval '30 days'),
    'staff', (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id = _conversation_id AND m.role IN ('admin', 'editor')),
    'posts', (SELECT count(*) FROM public.messages m WHERE m.conversation_id = _conversation_id AND m.deleted_at IS NULL),
    'views', (SELECT count(*) FROM public.post_views v JOIN public.messages m ON m.id = v.message_id WHERE m.conversation_id = _conversation_id AND m.deleted_at IS NULL),
    'reactions', (SELECT count(*) FROM public.message_reactions r JOIN public.messages m ON m.id = r.message_id WHERE m.conversation_id = _conversation_id AND m.deleted_at IS NULL));
END;
$function$;
REVOKE ALL ON FUNCTION public.community_stats(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.community_stats(UUID) TO authenticated, service_role;

-- ===== Notifications =====
CREATE OR REPLACE FUNCTION public.set_conversation_muted(_conversation_id UUID, _muted BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  UPDATE public.conversation_members SET muted = coalesce(_muted, false) WHERE conversation_id = _conversation_id AND user_id = _uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not allowed'; END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_conversation_muted(UUID, BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_conversation_muted(UUID, BOOLEAN) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notify_cube_message_members()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
BEGIN
  INSERT INTO public.chat_notifications (user_id, conversation_id, message_id, event_type, title, body)
  SELECT m.user_id, NEW.conversation_id, NEW.id, 'message', coalesce(c.title, 'Cube Chat'), left(NEW.content, 160)
  FROM public.conversation_members m JOIN public.conversations c ON c.id = NEW.conversation_id
  WHERE m.conversation_id = NEW.conversation_id AND m.user_id <> NEW.sender_id AND NOT m.muted;
  UPDATE public.conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$function$;

-- ===== Subscribers =====
CREATE OR REPLACE FUNCTION public.remove_conversation_member(_conversation_id UUID, _target_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _actor_role TEXT; _target_role TEXT; _type TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  _actor_role := public.conversation_role(_conversation_id, _uid); _target_role := public.conversation_role(_conversation_id, _target_id);
  IF _target_role = '' OR _target_role = 'owner' THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT type INTO _type FROM public.conversations WHERE id = _conversation_id;
  IF _uid <> _target_id THEN
    IF _type = 'community' THEN
      IF NOT public.community_can(_conversation_id, _uid, 'subscribers') OR (_actor_role <> 'owner' AND _target_role <> 'member') THEN RAISE EXCEPTION 'Not allowed'; END IF;
    ELSIF _actor_role NOT IN ('owner', 'admin') OR (_actor_role = 'admin' AND _target_role = 'admin') THEN RAISE EXCEPTION 'Not allowed';
    END IF;
  END IF;
  DELETE FROM public.conversation_members WHERE conversation_id = _conversation_id AND user_id = _target_id;
  IF _type = 'community' AND _uid <> _target_id THEN PERFORM public.log_community_action(_conversation_id, 'subscriber_removed', _target_id); END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.add_conversation_member(_conversation_id UUID, _target_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _conversation public.conversations%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _conversation FROM public.conversations WHERE id = _conversation_id;
  IF _conversation.id IS NULL OR _conversation.type = 'direct' THEN RAISE EXCEPTION 'Conversation unavailable'; END IF;
  IF _conversation.type = 'community' THEN
    IF NOT public.community_can(_conversation_id, _uid, 'subscribers') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  ELSIF NOT public.is_conversation_member(_conversation_id, _uid) OR (public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin') AND _conversation.invite_permission <> 'members') THEN RAISE EXCEPTION 'Not allowed';
  END IF;
  IF NOT public.can_invite_cube_user(_uid, _target_id, _conversation.type) THEN RAISE EXCEPTION 'User cannot be invited'; END IF;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_conversation_id, _target_id, 'member') ON CONFLICT DO NOTHING;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_conversation_invite(_conversation_id UUID, _expires_at TIMESTAMPTZ DEFAULT NULL, _max_uses INTEGER DEFAULT NULL)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _token UUID; _permission TEXT; _type TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT invite_permission, type INTO _permission, _type FROM public.conversations WHERE id = _conversation_id AND type IN ('group', 'community', 'workgroup');
  IF _permission IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _type = 'community' THEN
    IF NOT public.community_can(_conversation_id, _uid, 'subscribers') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  ELSIF NOT public.is_conversation_member(_conversation_id, _uid) OR (public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin') AND _permission <> 'members') THEN RAISE EXCEPTION 'Not allowed';
  END IF;
  IF _expires_at IS NOT NULL AND _expires_at <= now() THEN RAISE EXCEPTION 'Invalid expiration'; END IF;
  INSERT INTO public.conversation_invites (conversation_id, created_by, expires_at, max_uses) VALUES (_conversation_id, _uid, _expires_at, _max_uses) RETURNING token INTO _token;
  RETURN _token;
END;
$function$;

CREATE OR REPLACE FUNCTION public.list_community_join_requests(_conversation_id UUID)
RETURNS TABLE (id UUID, user_id UUID, username TEXT, full_name TEXT, avatar_url TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.community_can(_conversation_id, _uid, 'subscribers') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN QUERY
  SELECT r.id, r.user_id, p.username, p.full_name, p.avatar_url, r.created_at
  FROM public.community_join_requests r JOIN public.profiles p ON p.id = r.user_id
  WHERE r.conversation_id = _conversation_id AND r.status = 'pending' ORDER BY r.created_at;
END;
$function$;

CREATE OR REPLACE FUNCTION public.respond_community_join(_request_id UUID, _accept BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _request public.community_join_requests%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _request FROM public.community_join_requests WHERE id = _request_id AND status = 'pending';
  IF _request.id IS NULL OR NOT public.community_can(_request.conversation_id, _uid, 'subscribers') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.community_join_requests SET status = CASE WHEN _accept THEN 'accepted' ELSE 'declined' END, responded_at = now() WHERE id = _request_id;
  IF _accept THEN INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_request.conversation_id, _request.user_id, 'member') ON CONFLICT DO NOTHING; END IF;
  PERFORM public.log_community_action(_request.conversation_id, CASE WHEN _accept THEN 'request_accepted' ELSE 'request_declined' END, _request.user_id);
END;
$function$;

DROP POLICY "Applicants and managers read join requests" ON public.community_join_requests;
CREATE POLICY "Applicants and managers read join requests" ON public.community_join_requests FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR public.community_can(conversation_id, (select auth.uid()), 'subscribers'));

-- ===== Appearance =====
DROP POLICY "Members update permitted conversation settings" ON public.conversations;
CREATE POLICY "Members update permitted conversation settings" ON public.conversations FOR UPDATE TO authenticated
  USING (CASE WHEN type = 'community' THEN public.community_can(id, (select auth.uid()), 'appearance')
    ELSE public.conversation_role(id, (select auth.uid())) IN ('owner', 'admin') OR (info_permission = 'members' AND public.is_conversation_member(id, (select auth.uid()))) END)
  WITH CHECK (CASE WHEN type = 'community' THEN public.community_can(id, (select auth.uid()), 'appearance')
    ELSE public.conversation_role(id, (select auth.uid())) IN ('owner', 'admin') OR (info_permission = 'members' AND public.is_conversation_member(id, (select auth.uid()))) END);

CREATE OR REPLACE FUNCTION public.protect_cube_conversation_identity()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = 'public'
AS $function$
BEGIN
  IF NEW.type IS DISTINCT FROM OLD.type OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.direct_key IS DISTINCT FROM OLD.direct_key THEN RAISE EXCEPTION 'Conversation identity cannot be changed'; END IF;
  IF (NEW.invite_permission IS DISTINCT FROM OLD.invite_permission OR NEW.info_permission IS DISTINCT FROM OLD.info_permission OR NEW.is_public IS DISTINCT FROM OLD.is_public) AND auth.uid() IS NOT NULL THEN
    IF OLD.type = 'community' THEN
      IF public.conversation_role(OLD.id, auth.uid()) <> 'owner' THEN RAISE EXCEPTION 'Not allowed'; END IF;
    ELSIF public.conversation_role(OLD.id, auth.uid()) NOT IN ('owner', 'admin') THEN RAISE EXCEPTION 'Not allowed';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_community_appearance()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'conversations' THEN
    IF NEW.type = 'community' AND (NEW.title IS DISTINCT FROM OLD.title OR NEW.description IS DISTINCT FROM OLD.description OR NEW.avatar_url IS DISTINCT FROM OLD.avatar_url OR NEW.is_public IS DISTINCT FROM OLD.is_public) THEN
      PERFORM public.log_community_action(NEW.id, 'appearance_updated');
    END IF;
  ELSIF NEW.cover_url IS DISTINCT FROM OLD.cover_url OR NEW.username IS DISTINCT FROM OLD.username THEN
    PERFORM public.log_community_action(NEW.conversation_id, 'appearance_updated');
  END IF;
  RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.log_community_appearance() FROM public, anon, authenticated;
CREATE TRIGGER log_conversation_appearance AFTER UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.log_community_appearance();
CREATE TRIGGER log_community_appearance AFTER UPDATE ON public.communities FOR EACH ROW EXECUTE FUNCTION public.log_community_appearance();

DROP POLICY "Community managers update metadata" ON public.communities;
CREATE POLICY "Community managers update metadata" ON public.communities FOR UPDATE TO authenticated
  USING (public.community_can(conversation_id, (select auth.uid()), 'appearance'))
  WITH CHECK (public.community_can(conversation_id, (select auth.uid()), 'appearance'));

CREATE OR REPLACE FUNCTION public.can_upload_chat_avatar(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _parts TEXT[] := storage.foldername(_name); _target UUID;
BEGIN
  IF _user_id IS NULL OR _parts IS NULL OR array_length(_parts, 1) < 2 THEN RETURN false; END IF;
  IF _parts[2] !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN false; END IF;
  _target := _parts[2]::uuid;
  IF _parts[1] = 'user' THEN RETURN _target = _user_id; END IF;
  IF _parts[1] = 'conversation' THEN
    IF EXISTS (SELECT 1 FROM public.conversations WHERE id = _target AND type = 'community') THEN RETURN public.community_can(_target, _user_id, 'appearance'); END IF;
    RETURN public.conversation_role(_target, _user_id) IN ('owner', 'admin');
  END IF;
  RETURN false;
END;
$function$;

-- ===== Media of public communities is readable by its readers =====
CREATE OR REPLACE FUNCTION public.can_access_chat_file(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.message_attachments a JOIN public.messages m ON m.id = a.message_id WHERE a.storage_path = _name AND a.bucket_id = 'chat-attachments' AND m.deleted_at IS NULL AND public.can_read_conversation(m.conversation_id, _user_id));
$function$;
DROP POLICY "Participants read attachments" ON public.message_attachments;
CREATE POLICY "Participants read attachments" ON public.message_attachments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND m.deleted_at IS NULL AND public.can_read_conversation(m.conversation_id, (select auth.uid()))));

-- ===== Ownership =====
CREATE OR REPLACE FUNCTION public.transfer_conversation_ownership(_conversation_id UUID, _target_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _type TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT type INTO _type FROM public.conversations WHERE id = _conversation_id FOR UPDATE;
  IF _type IS NULL OR _type = 'direct' OR public.conversation_role(_conversation_id, _uid) <> 'owner' OR NOT public.is_conversation_member(_conversation_id, _target_id) OR _target_id = _uid THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.conversation_members SET role = 'admin' WHERE conversation_id = _conversation_id AND user_id = _uid;
  UPDATE public.conversation_members SET role = 'owner' WHERE conversation_id = _conversation_id AND user_id = _target_id;
  DELETE FROM public.community_permissions WHERE conversation_id = _conversation_id AND user_id IN (_uid, _target_id);
  IF _type = 'community' THEN PERFORM public.log_community_action(_conversation_id, 'ownership_transferred', _target_id); END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_community(_conversation_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.conversation_role(_conversation_id, _uid) <> 'owner' OR NOT EXISTS (SELECT 1 FROM public.conversations WHERE id = _conversation_id AND type = 'community') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  DELETE FROM public.conversations WHERE id = _conversation_id AND type = 'community';
END;
$function$;
REVOKE ALL ON FUNCTION public.delete_community(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_community(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_group_conversation(_title TEXT, _description TEXT DEFAULT '', _type TEXT DEFAULT 'group', _member_ids UUID[] DEFAULT '{}', _is_public BOOLEAN DEFAULT false)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _id UUID; _member UUID;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _type NOT IN ('group', 'community', 'workgroup') THEN RAISE EXCEPTION 'Invalid conversation type'; END IF;
  IF char_length(trim(coalesce(_title, ''))) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid title'; END IF;
  INSERT INTO public.conversations (type, title, description, created_by, is_public) VALUES (_type, trim(_title), left(coalesce(_description, ''), 1000), _uid, CASE WHEN _type = 'community' THEN _is_public ELSE false END) RETURNING id INTO _id;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_id, _uid, 'owner');
  IF _type = 'community' THEN INSERT INTO public.communities (conversation_id) VALUES (_id) ON CONFLICT DO NOTHING; END IF;
  FOREACH _member IN ARRAY _member_ids LOOP
    IF public.can_invite_cube_user(_uid, _member, _type) THEN
      INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_id, _member, 'member') ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
  RETURN _id;
END;
$function$;

-- ===== Public profile of another person =====
CREATE OR REPLACE FUNCTION public.get_cube_public_profile(_user_id UUID)
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _p RECORD; _self BOOLEAN; _contact BOOLEAN; _related BOOLEAN; _show_communities BOOLEAN;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT p.id, p.username, p.full_name, p.bio, p.avatar_url, p.cover_id, p.last_seen_at,
    coalesce(s.avatar_visibility, 'everyone') AS av, coalesce(s.cover_visibility, 'everyone') AS cv,
    coalesce(s.communities_visibility, 'contacts') AS mv, coalesce(s.username_visibility, 'everyone') AS uv,
    coalesce(s.activity_visibility, 'contacts') AS tv, coalesce(s.show_online, true) AS so
  INTO _p FROM public.profiles p LEFT JOIN public.user_privacy_settings s ON s.user_id = p.id WHERE p.id = _user_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  _self := _user_id = _uid;
  IF NOT _self AND EXISTS (SELECT 1 FROM public.user_blocks WHERE blocker_id = _user_id AND blocked_id = _uid) THEN RETURN NULL; END IF;
  _contact := public.are_cube_contacts(_user_id, _uid);
  _related := _self OR _contact
    OR EXISTS (SELECT 1 FROM public.conversation_members mine JOIN public.conversation_members theirs ON theirs.conversation_id = mine.conversation_id WHERE mine.user_id = _uid AND theirs.user_id = _user_id)
    OR EXISTS (SELECT 1 FROM public.contact_requests r WHERE (r.sender_id = _uid AND r.recipient_id = _user_id) OR (r.recipient_id = _uid AND r.sender_id = _user_id))
    OR EXISTS (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id = _uid AND b.blocked_id = _user_id);
  IF NOT _related AND _p.uv <> 'everyone' THEN RETURN NULL; END IF;
  _show_communities := _self OR _p.mv = 'everyone' OR (_p.mv = 'contacts' AND _contact);
  RETURN jsonb_build_object(
    'id', _p.id, 'username', _p.username, 'full_name', _p.full_name, 'bio', _p.bio,
    'avatar_url', CASE WHEN _self OR _p.av = 'everyone' OR (_p.av = 'contacts' AND _contact) THEN _p.avatar_url END,
    'cover_id', CASE WHEN _self OR _p.cv = 'everyone' OR (_p.cv = 'contacts' AND _contact) THEN _p.cover_id END,
    'last_seen_at', CASE WHEN _p.so AND (_self OR _p.tv = 'everyone' OR (_p.tv = 'contacts' AND _contact)) THEN _p.last_seen_at END,
    'is_contact', _contact,
    'is_blocked', EXISTS (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id = _uid AND b.blocked_id = _user_id),
    'can_message', public.can_message_cube_user(_uid, _user_id),
    'communities', CASE WHEN _show_communities THEN (
      SELECT coalesce(jsonb_agg(jsonb_build_object('conversation_id', c.id, 'title', c.title, 'avatar_url', c.avatar_url) ORDER BY c.title), '[]'::jsonb)
      FROM public.conversations c
      JOIN public.conversation_members a ON a.conversation_id = c.id AND a.user_id = _uid
      JOIN public.conversation_members b ON b.conversation_id = c.id AND b.user_id = _user_id
      WHERE c.type = 'community') END);
END;
$function$;
REVOKE ALL ON FUNCTION public.get_cube_public_profile(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_cube_public_profile(UUID) TO authenticated, service_role;