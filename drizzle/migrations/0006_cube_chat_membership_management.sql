CREATE OR REPLACE FUNCTION public.list_community_join_requests(_conversation_id UUID)
RETURNS TABLE (id UUID, user_id UUID, username TEXT, full_name TEXT, avatar_url TEXT, created_at TIMESTAMPTZ)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.conversation_role(_conversation_id, _uid) NOT IN ('owner', 'admin', 'moderator') THEN RAISE EXCEPTION 'Not allowed'; END IF;
  RETURN QUERY
  SELECT r.id, r.user_id, p.username, p.full_name, p.avatar_url, r.created_at
  FROM public.community_join_requests r JOIN public.profiles p ON p.id = r.user_id
  WHERE r.conversation_id = _conversation_id AND r.status = 'pending' ORDER BY r.created_at;
END;
$function$;
REVOKE ALL ON FUNCTION public.list_community_join_requests(UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.list_community_join_requests(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.transfer_conversation_ownership(_conversation_id UUID, _target_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _uid UUID := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF public.conversation_role(_conversation_id, _uid) <> 'owner' OR public.conversation_role(_conversation_id, _target_id) IS NULL OR _target_id = _uid THEN RAISE EXCEPTION 'Not allowed'; END IF;
  UPDATE public.conversation_members SET role = 'admin' WHERE conversation_id = _conversation_id AND user_id = _uid;
  UPDATE public.conversation_members SET role = 'owner' WHERE conversation_id = _conversation_id AND user_id = _target_id;
END;
$function$;
REVOKE ALL ON FUNCTION public.transfer_conversation_ownership(UUID, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.transfer_conversation_ownership(UUID, UUID) TO authenticated, service_role;
