CREATE TABLE public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL CHECK (type IN ('direct', 'group', 'community', 'workgroup')),
  title TEXT,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  is_public BOOLEAN NOT NULL DEFAULT false,
  direct_key TEXT,
  invite_permission TEXT NOT NULL DEFAULT 'admins' CHECK (invite_permission IN ('admins', 'members')),
  info_permission TEXT NOT NULL DEFAULT 'admins' CHECK (info_permission IN ('admins', 'members')),
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (type <> 'direct' OR direct_key IS NOT NULL),
  CHECK (type = 'direct' OR char_length(trim(coalesce(title, ''))) BETWEEN 1 AND 100),
  CHECK (type <> 'community' OR is_public = is_public)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX conversations_direct_key_unique ON public.conversations (direct_key) WHERE type = 'direct';
CREATE INDEX conversations_public_type_idx ON public.conversations (type, is_public, last_message_at DESC) WHERE type = 'community';
CREATE INDEX conversations_last_message_idx ON public.conversations (last_message_at DESC);
CREATE TRIGGER conversations_touch BEFORE UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.conversation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'moderator', 'member')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_read_at TIMESTAMPTZ,
  UNIQUE (conversation_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversation_members TO authenticated;
GRANT ALL ON public.conversation_members TO service_role;
ALTER TABLE public.conversation_members ENABLE ROW LEVEL SECURITY;
CREATE INDEX conversation_members_user_idx ON public.conversation_members (user_id, conversation_id);
CREATE INDEX conversation_members_conversation_idx ON public.conversation_members (conversation_id, role, user_id);

CREATE TABLE public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '',
  message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'video', 'audio', 'voice', 'file', 'result', 'post')),
  reply_to_message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  forwarded_from_message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (char_length(content) <= 10000),
  UNIQUE (sender_id, client_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX messages_conversation_created_idx ON public.messages (conversation_id, created_at DESC, id DESC);
CREATE INDEX messages_reply_idx ON public.messages (reply_to_message_id) WHERE reply_to_message_id IS NOT NULL;
CREATE INDEX messages_sender_idx ON public.messages (sender_id, created_at DESC);

CREATE TABLE public.message_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  bucket_id TEXT NOT NULL DEFAULT 'chat-attachments',
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_size BIGINT NOT NULL CHECK (file_size > 0 AND file_size <= 26214400),
  mime_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (bucket_id, storage_path)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_attachments TO authenticated;
GRANT ALL ON public.message_attachments TO service_role;
ALTER TABLE public.message_attachments ENABLE ROW LEVEL SECURITY;
CREATE INDEX message_attachments_message_idx ON public.message_attachments (message_id);

CREATE TABLE public.message_reactions (
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL CHECK (char_length(emoji) BETWEEN 1 AND 16),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (message_id, user_id, emoji)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_reactions TO authenticated;
GRANT ALL ON public.message_reactions TO service_role;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
CREATE INDEX message_reactions_user_idx ON public.message_reactions (user_id, message_id);

CREATE TABLE public.message_reads (
  message_id UUID NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  delivered_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ,
  PRIMARY KEY (message_id, user_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_reads TO authenticated;
GRANT ALL ON public.message_reads TO service_role;
ALTER TABLE public.message_reads ENABLE ROW LEVEL SECURITY;
CREATE INDEX message_reads_user_idx ON public.message_reads (user_id, read_at, message_id);

CREATE TABLE public.chat_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL DEFAULT 'message' CHECK (event_type IN ('message', 'mention', 'invite', 'request')),
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_notifications TO authenticated;
GRANT ALL ON public.chat_notifications TO service_role;
ALTER TABLE public.chat_notifications ENABLE ROW LEVEL SECURITY;
CREATE INDEX chat_notifications_user_idx ON public.chat_notifications (user_id, is_read, created_at DESC);

CREATE OR REPLACE FUNCTION public.is_conversation_member(_conversation_id UUID, _user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$ SELECT EXISTS (SELECT 1 FROM public.conversation_members WHERE conversation_id = _conversation_id AND user_id = _user_id) $function$;
REVOKE ALL ON FUNCTION public.is_conversation_member(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_read_conversation(_conversation_id UUID, _user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = _conversation_id AND (c.is_public AND c.type = 'community' OR EXISTS (SELECT 1 FROM public.conversation_members m WHERE m.conversation_id = c.id AND m.user_id = _user_id)))
$function$;
REVOKE ALL ON FUNCTION public.can_read_conversation(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_read_conversation(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.conversation_role(_conversation_id UUID, _user_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$ SELECT role FROM public.conversation_members WHERE conversation_id = _conversation_id AND user_id = _user_id $function$;
REVOKE ALL ON FUNCTION public.conversation_role(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.conversation_role(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.are_cube_contacts(_first_id UUID, _second_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$ SELECT EXISTS (SELECT 1 FROM public.contacts WHERE user_id = _first_id AND contact_id = _second_id) $function$;
REVOKE ALL ON FUNCTION public.are_cube_contacts(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.are_cube_contacts(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_message_cube_user(_sender_id UUID, _recipient_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _setting TEXT;
BEGIN
  IF _sender_id IS NULL OR _recipient_id IS NULL OR _sender_id = _recipient_id THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = _sender_id AND blocked_id = _recipient_id) OR (blocker_id = _recipient_id AND blocked_id = _sender_id)) THEN RETURN false; END IF;
  SELECT direct_messages INTO _setting FROM public.user_privacy_settings WHERE user_id = _recipient_id;
  RETURN coalesce(_setting, 'contacts') = 'everyone' OR (coalesce(_setting, 'contacts') = 'contacts' AND public.are_cube_contacts(_recipient_id, _sender_id));
END;
$function$;
REVOKE ALL ON FUNCTION public.can_message_cube_user(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_message_cube_user(UUID, UUID) TO authenticated, service_role;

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
  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.can_send_cube_message(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_send_cube_message(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_invite_cube_user(_inviter_id UUID, _target_id UUID, _kind TEXT DEFAULT 'group')
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _setting TEXT;
BEGIN
  IF _inviter_id IS NULL OR _target_id IS NULL OR _inviter_id = _target_id THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.user_blocks WHERE (blocker_id = _inviter_id AND blocked_id = _target_id) OR (blocker_id = _target_id AND blocked_id = _inviter_id)) THEN RETURN false; END IF;
  IF _kind = 'community' THEN SELECT community_invites INTO _setting FROM public.user_privacy_settings WHERE user_id = _target_id;
  ELSE SELECT group_invites INTO _setting FROM public.user_privacy_settings WHERE user_id = _target_id; END IF;
  RETURN coalesce(_setting, 'contacts') = 'everyone' OR (coalesce(_setting, 'contacts') = 'contacts' AND public.are_cube_contacts(_target_id, _inviter_id));
END;
$function$;
REVOKE ALL ON FUNCTION public.can_invite_cube_user(UUID, UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_invite_cube_user(UUID, UUID, TEXT) TO authenticated, service_role;

CREATE POLICY "Members and public community visitors read conversations" ON public.conversations
  FOR SELECT TO authenticated USING (public.can_read_conversation(id, (select auth.uid())));
CREATE POLICY "Members update permitted conversation settings" ON public.conversations
  FOR UPDATE TO authenticated
  USING (public.conversation_role(id, (select auth.uid())) IN ('owner', 'admin') OR (invite_permission = 'members' AND public.is_conversation_member(id, (select auth.uid()))))
  WITH CHECK (public.conversation_role(id, (select auth.uid())) IN ('owner', 'admin') OR (invite_permission = 'members' AND public.is_conversation_member(id, (select auth.uid()))));
CREATE POLICY "Members read membership lists" ON public.conversation_members
  FOR SELECT TO authenticated USING (public.is_conversation_member(conversation_id, (select auth.uid())));
CREATE POLICY "Participants read accessible messages" ON public.messages
  FOR SELECT TO authenticated USING (public.can_read_conversation(conversation_id, (select auth.uid())));
CREATE POLICY "Members send messages" ON public.messages
  FOR INSERT TO authenticated WITH CHECK (sender_id = (select auth.uid()) AND public.can_send_cube_message(conversation_id, (select auth.uid())));
CREATE POLICY "Participants read attachments" ON public.message_attachments
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.can_read_conversation(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Senders add attachments" ON public.message_attachments
  FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND m.sender_id = (select auth.uid()) AND public.can_send_cube_message(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Senders remove attachments" ON public.message_attachments
  FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND m.sender_id = (select auth.uid())));
CREATE POLICY "Participants read reactions" ON public.message_reactions
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.can_read_conversation(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Members add reactions" ON public.message_reactions
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.is_conversation_member(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Users remove own reactions" ON public.message_reactions
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Participants read delivery statuses" ON public.message_reads
  FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.can_read_conversation(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Members record own delivery" ON public.message_reads
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()) AND EXISTS (SELECT 1 FROM public.messages m WHERE m.id = message_id AND public.is_conversation_member(m.conversation_id, (select auth.uid()))));
CREATE POLICY "Users read own chat notifications" ON public.chat_notifications
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users update own chat notifications" ON public.chat_notifications
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own chat notifications" ON public.chat_notifications
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.create_direct_conversation(_target_id UUID)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _id UUID; _key TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.can_message_cube_user(_uid, _target_id) THEN RAISE EXCEPTION 'Direct messages are unavailable'; END IF;
  _key := least(_uid::text, _target_id::text) || ':' || greatest(_uid::text, _target_id::text);
  SELECT id INTO _id FROM public.conversations WHERE direct_key = _key AND type = 'direct';
  IF _id IS NOT NULL THEN RETURN _id; END IF;
  INSERT INTO public.conversations (type, created_by, direct_key) VALUES ('direct', _uid, _key) ON CONFLICT DO NOTHING RETURNING id INTO _id;
  IF _id IS NULL THEN SELECT id INTO _id FROM public.conversations WHERE direct_key = _key AND type = 'direct'; RETURN _id; END IF;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_id, _uid, 'member'), (_id, _target_id, 'member') ON CONFLICT DO NOTHING;
  RETURN _id;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_direct_conversation(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_direct_conversation(UUID) TO authenticated, service_role;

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
  FOREACH _member IN ARRAY _member_ids LOOP
    IF public.can_invite_cube_user(_uid, _member, _type) THEN
      INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_id, _member, 'member') ON CONFLICT DO NOTHING;
    END IF;
  END LOOP;
  RETURN _id;
END;
$function$;
REVOKE ALL ON FUNCTION public.create_group_conversation(TEXT, TEXT, TEXT, UUID[], BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_group_conversation(TEXT, TEXT, TEXT, UUID[], BOOLEAN) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.add_conversation_member(_conversation_id UUID, _target_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _conversation public.conversations%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _conversation FROM public.conversations WHERE id = _conversation_id;
  IF _conversation.id IS NULL OR _conversation.type = 'direct' THEN RAISE EXCEPTION 'Conversation unavailable'; END IF;
  IF NOT public.is_conversation_member(_conversation_id, _uid) OR (public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin') AND _conversation.invite_permission <> 'members') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF NOT public.can_invite_cube_user(_uid, _target_id, _conversation.type) THEN RAISE EXCEPTION 'User cannot be invited'; END IF;
  INSERT INTO public.conversation_members (conversation_id, user_id, role) VALUES (_conversation_id, _target_id, 'member') ON CONFLICT DO NOTHING;
END;
$function$;
REVOKE ALL ON FUNCTION public.add_conversation_member(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.add_conversation_member(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.set_conversation_member_role(_conversation_id UUID, _target_id UUID, _role TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _actor_role TEXT; _target_role TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _role NOT IN ('admin', 'moderator', 'member') THEN RAISE EXCEPTION 'Invalid role'; END IF;
  _actor_role := public.conversation_role(_conversation_id, _uid); _target_role := public.conversation_role(_conversation_id, _target_id);
  IF _actor_role NOT IN ('owner', 'admin') OR _target_role = 'owner' OR (_actor_role = 'admin' AND _target_role = 'admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _actor_role = 'admin' AND _role = 'admin' THEN RAISE EXCEPTION 'Only owner can appoint administrators'; END IF;
  UPDATE public.conversation_members SET role = _role WHERE conversation_id = _conversation_id AND user_id = _target_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_conversation_member_role(UUID, UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_conversation_member_role(UUID, UUID, TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.remove_conversation_member(_conversation_id UUID, _target_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _actor_role TEXT; _target_role TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  _actor_role := public.conversation_role(_conversation_id, _uid); _target_role := public.conversation_role(_conversation_id, _target_id);
  IF _target_role IS NULL OR _target_role = 'owner' THEN RAISE EXCEPTION 'Not allowed'; END IF;
  IF _uid <> _target_id AND (_actor_role NOT IN ('owner', 'admin') OR (_actor_role = 'admin' AND _target_role = 'admin')) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  DELETE FROM public.conversation_members WHERE conversation_id = _conversation_id AND user_id = _target_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.remove_conversation_member(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.remove_conversation_member(UUID, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.delete_cube_message(_message_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _message public.messages%ROWTYPE; _role TEXT;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _message FROM public.messages WHERE id = _message_id AND deleted_at IS NULL;
  IF _message.id IS NULL THEN RAISE EXCEPTION 'Message not found'; END IF;
  _role := public.conversation_role(_message.conversation_id, _uid);
  IF _message.sender_id <> _uid AND _role NOT IN ('owner', 'admin', 'moderator') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.messages SET deleted_at = now(), content = '', is_pinned = false WHERE id = _message_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.delete_cube_message(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.delete_cube_message(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.toggle_cube_message_pin(_message_id UUID, _pinned BOOLEAN)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _conversation_id UUID;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT conversation_id INTO _conversation_id FROM public.messages WHERE id = _message_id AND deleted_at IS NULL;
  IF _conversation_id IS NULL OR public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin', 'moderator') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.messages SET is_pinned = _pinned WHERE id = _message_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.toggle_cube_message_pin(UUID, BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.toggle_cube_message_pin(UUID, BOOLEAN) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mark_conversation_read(_conversation_id UUID, _mark_read BOOLEAN DEFAULT true)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _receipts BOOLEAN := true; _read_at TIMESTAMPTZ := now();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF NOT public.is_conversation_member(_conversation_id, _uid) THEN RAISE EXCEPTION 'Not allowed'; END IF;
  SELECT read_receipts INTO _receipts FROM public.user_privacy_settings WHERE user_id = _uid;
  INSERT INTO public.message_reads (message_id, user_id, delivered_at, read_at)
  SELECT id, _uid, now(), CASE WHEN _mark_read AND coalesce(_receipts, true) THEN _read_at ELSE NULL END FROM public.messages
  WHERE conversation_id = _conversation_id AND sender_id <> _uid AND deleted_at IS NULL
  ON CONFLICT (message_id, user_id) DO UPDATE SET read_at = CASE WHEN _mark_read AND coalesce(_receipts, true) THEN _read_at ELSE public.message_reads.read_at END;
  IF _mark_read THEN UPDATE public.conversation_members SET last_read_at = _read_at WHERE conversation_id = _conversation_id AND user_id = _uid; END IF;
  UPDATE public.chat_notifications SET is_read = true WHERE user_id = _uid AND conversation_id = _conversation_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.mark_conversation_read(UUID, BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(UUID, BOOLEAN) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.notify_cube_message_members()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
BEGIN
  INSERT INTO public.chat_notifications (user_id, conversation_id, message_id, event_type, title, body)
  SELECT m.user_id, NEW.conversation_id, NEW.id, 'message', coalesce(c.title, 'Cube Chat'), left(NEW.content, 160)
  FROM public.conversation_members m JOIN public.conversations c ON c.id = NEW.conversation_id
  WHERE m.conversation_id = NEW.conversation_id AND m.user_id <> NEW.sender_id;
  UPDATE public.conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER cube_message_notification AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_cube_message_members();

ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reads;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_notifications;
