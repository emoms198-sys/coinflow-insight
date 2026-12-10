CREATE INDEX community_moderation_message_idx ON public.community_moderation (message_id);
CREATE INDEX community_moderation_target_user_idx ON public.community_moderation (target_user_id);

CREATE OR REPLACE FUNCTION public.can_access_chat_file(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _parts TEXT[] := storage.foldername(_name); _conversation_id UUID;
BEGIN
  IF _user_id IS NULL OR _parts IS NULL OR array_length(_parts, 1) < 3 OR _parts[1] !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN false; END IF;
  _conversation_id := _parts[1]::uuid;
  RETURN public.can_read_conversation(_conversation_id, _user_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.can_access_chat_file(TEXT, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_access_chat_file(TEXT, UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.can_upload_chat_file(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _parts TEXT[] := storage.foldername(_name); _conversation_id UUID; _message_id UUID;
BEGIN
  IF _user_id IS NULL OR _parts IS NULL OR array_length(_parts, 1) < 3 THEN RETURN false; END IF;
  IF _parts[1] !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' OR _parts[2] !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN RETURN false; END IF;
  _conversation_id := _parts[1]::uuid; _message_id := _parts[2]::uuid;
  RETURN EXISTS (SELECT 1 FROM public.messages m WHERE m.id = _message_id AND m.conversation_id = _conversation_id AND m.sender_id = _user_id AND m.deleted_at IS NULL AND public.can_send_cube_message(m.conversation_id, _user_id));
END;
$function$;
REVOKE ALL ON FUNCTION public.can_upload_chat_file(TEXT, UUID) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_upload_chat_file(TEXT, UUID) TO authenticated, service_role;

CREATE POLICY "Chat participants read private attachments" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'chat-attachments' AND public.can_access_chat_file(name, (select auth.uid())));
CREATE POLICY "Message senders upload private attachments" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'chat-attachments' AND public.can_upload_chat_file(name, (select auth.uid())));
CREATE POLICY "Message senders replace own attachments" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'chat-attachments' AND public.can_upload_chat_file(name, (select auth.uid())))
  WITH CHECK (bucket_id = 'chat-attachments' AND public.can_upload_chat_file(name, (select auth.uid())));
CREATE POLICY "Message senders delete own attachments" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'chat-attachments' AND public.can_upload_chat_file(name, (select auth.uid())));
