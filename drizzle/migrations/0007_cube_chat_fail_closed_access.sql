CREATE OR REPLACE FUNCTION public.conversation_role(_conversation_id UUID, _user_id UUID)
RETURNS TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = 'public'
AS $$ SELECT coalesce((SELECT role FROM public.conversation_members WHERE conversation_id = _conversation_id AND user_id = _user_id), '') $$;

DO $block$
DECLARE f record; definition text;
BEGIN
  FOR f IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public' AND p.proname IN ('can_access_chat_file','can_upload_chat_file','can_access_chat_avatar','can_upload_chat_avatar') LOOP
    definition := pg_get_functiondef(f.oid);
    definition := replace(definition, 'array_length(_parts, 1) < 3', 'array_length(_parts, 1) < 2');
    EXECUTE definition;
  END LOOP;
END;
$block$;