DROP POLICY "Members update permitted conversation settings" ON public.conversations;
CREATE POLICY "Members update permitted conversation settings" ON public.conversations
  FOR UPDATE TO authenticated
  USING (public.conversation_role(id, (select auth.uid())) IN ('owner', 'admin') OR (info_permission = 'members' AND public.is_conversation_member(id, (select auth.uid()))))
  WITH CHECK (public.conversation_role(id, (select auth.uid())) IN ('owner', 'admin') OR (info_permission = 'members' AND public.is_conversation_member(id, (select auth.uid()))));

CREATE OR REPLACE FUNCTION public.protect_cube_conversation_identity()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = 'public'
AS $function$
BEGIN
  IF NEW.type IS DISTINCT FROM OLD.type OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.direct_key IS DISTINCT FROM OLD.direct_key THEN
    RAISE EXCEPTION 'Conversation identity cannot be changed';
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER protect_cube_conversation_identity BEFORE UPDATE ON public.conversations FOR EACH ROW EXECUTE FUNCTION public.protect_cube_conversation_identity();

CREATE OR REPLACE FUNCTION public.discover_cube_communities(_query TEXT DEFAULT '')
RETURNS TABLE (conversation_id UUID, title TEXT, description TEXT, avatar_url TEXT, is_public BOOLEAN, member_count BIGINT, is_member BOOLEAN, request_status TEXT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid(); _q TEXT := trim(coalesce(_query, ''));
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  RETURN QUERY
  SELECT c.id, c.title, c.description, c.avatar_url, c.is_public,
    (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id = c.id),
    public.is_conversation_member(c.id, _uid),
    (SELECT r.status FROM public.community_join_requests r WHERE r.conversation_id = c.id AND r.user_id = _uid)
  FROM public.conversations c
  WHERE c.type = 'community' AND (_q = '' OR c.title ILIKE '%' || _q || '%' OR c.description ILIKE '%' || _q || '%')
  ORDER BY c.is_public DESC, c.last_message_at DESC LIMIT 100;
END;
$function$;
REVOKE ALL ON FUNCTION public.discover_cube_communities(TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.discover_cube_communities(TEXT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_access_typing_topic(_topic TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _id TEXT := substring(_topic from '^typing:([0-9a-fA-F-]{36})$');
BEGIN
  IF _id IS NULL OR _user_id IS NULL THEN RETURN false; END IF;
  RETURN public.is_conversation_member(_id::uuid, _user_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.can_access_typing_topic(TEXT, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_access_typing_topic(TEXT, UUID) TO authenticated, service_role;
CREATE POLICY "Chat members receive typing indicators" ON realtime.messages
  FOR SELECT TO authenticated
  USING (public.can_access_typing_topic(realtime.topic(), (select auth.uid())));

CREATE OR REPLACE FUNCTION public.can_attach_cube_result(_result_id UUID, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
BEGIN
  IF _result_id IS NULL THEN RETURN true; END IF;
  RETURN EXISTS (SELECT 1 FROM public.shared_results r WHERE r.id = _result_id AND (r.owner_id = _user_id OR EXISTS (SELECT 1 FROM public.messages m WHERE m.shared_result_id = r.id AND public.can_read_conversation(m.conversation_id, _user_id))));
END;
$function$;
REVOKE ALL ON FUNCTION public.can_attach_cube_result(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_attach_cube_result(UUID, UUID) TO authenticated, service_role;
DROP POLICY "Members send messages" ON public.messages;
CREATE POLICY "Members send messages" ON public.messages
  FOR INSERT TO authenticated WITH CHECK (
    sender_id = (select auth.uid())
    AND public.can_send_cube_message(conversation_id, (select auth.uid()))
    AND public.can_attach_cube_result(shared_result_id, (select auth.uid()))
  );
