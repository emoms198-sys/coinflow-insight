CREATE OR REPLACE FUNCTION public.ring_community_attachment()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = 'public'
AS $function$
DECLARE _cid UUID;
BEGIN
  SELECT m.conversation_id INTO _cid FROM public.messages m JOIN public.conversations c ON c.id = m.conversation_id WHERE m.id = NEW.message_id AND c.type = 'community';
  IF _cid IS NOT NULL THEN PERFORM public.ring_community(_cid, NEW.message_id); END IF;
  RETURN NULL;
END;
$function$;
REVOKE ALL ON FUNCTION public.ring_community_attachment() FROM public, anon, authenticated;
CREATE TRIGGER ring_community_attachment AFTER INSERT ON public.message_attachments FOR EACH ROW EXECUTE FUNCTION public.ring_community_attachment();