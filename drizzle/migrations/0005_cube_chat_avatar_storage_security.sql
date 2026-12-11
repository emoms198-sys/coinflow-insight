CREATE OR REPLACE FUNCTION public.can_access_chat_avatar(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _parts TEXT[] := storage.foldername(_name); _target UUID; _visibility TEXT; _online_contacts BOOLEAN;
BEGIN
  IF _user_id IS NULL OR _parts IS NULL OR array_length(_parts, 1) < 3 THEN RETURN false; END IF;
  IF _parts[2] !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN false; END IF;
  _target := _parts[2]::uuid;
  IF _parts[1] = 'conversation' THEN RETURN public.can_read_conversation(_target, _user_id); END IF;
  IF _parts[1] <> 'user' THEN RETURN false; END IF;
  IF _target = _user_id THEN RETURN true; END IF;
  SELECT avatar_visibility INTO _visibility FROM public.user_privacy_settings WHERE user_id = _target;
  IF coalesce(_visibility, 'everyone') = 'everyone' THEN RETURN true; END IF;
  IF _visibility = 'nobody' THEN RETURN false; END IF;
  RETURN public.are_cube_contacts(_target, _user_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.can_access_chat_avatar(TEXT, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_access_chat_avatar(TEXT, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_upload_chat_avatar(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _parts TEXT[] := storage.foldername(_name); _target UUID;
BEGIN
  IF _user_id IS NULL OR _parts IS NULL OR array_length(_parts, 1) < 3 THEN RETURN false; END IF;
  IF _parts[2] !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN false; END IF;
  _target := _parts[2]::uuid;
  IF _parts[1] = 'user' THEN RETURN _target = _user_id; END IF;
  IF _parts[1] = 'conversation' THEN RETURN public.conversation_role(_target, _user_id) IN ('owner', 'admin'); END IF;
  RETURN false;
END;
$function$;
REVOKE ALL ON FUNCTION public.can_upload_chat_avatar(TEXT, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_upload_chat_avatar(TEXT, UUID) TO authenticated, service_role;

CREATE POLICY "Allowed users read chat avatars" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'chat-avatars' AND public.can_access_chat_avatar(name, (select auth.uid())));
CREATE POLICY "Users and managers upload chat avatars" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'chat-avatars' AND public.can_upload_chat_avatar(name, (select auth.uid())));
CREATE POLICY "Users and managers replace chat avatars" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'chat-avatars' AND public.can_upload_chat_avatar(name, (select auth.uid()))) WITH CHECK (bucket_id = 'chat-avatars' AND public.can_upload_chat_avatar(name, (select auth.uid())));
CREATE POLICY "Users and managers delete chat avatars" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'chat-avatars' AND public.can_upload_chat_avatar(name, (select auth.uid())));
