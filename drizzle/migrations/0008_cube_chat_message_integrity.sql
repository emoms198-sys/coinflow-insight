CREATE OR REPLACE FUNCTION public.validate_cube_message_links() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NEW.reply_to_message_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.messages m WHERE m.id=NEW.reply_to_message_id AND m.conversation_id=NEW.conversation_id AND m.deleted_at IS NULL) THEN RAISE EXCEPTION 'Reply message unavailable'; END IF;
 IF NEW.forwarded_from_message_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.messages m WHERE m.id=NEW.forwarded_from_message_id AND m.deleted_at IS NULL AND public.can_read_conversation(m.conversation_id, NEW.sender_id)) THEN RAISE EXCEPTION 'Forward message unavailable'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_cube_message_links BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.validate_cube_message_links();
CREATE OR REPLACE FUNCTION public.validate_cube_attachment() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE cid uuid;
BEGIN
 SELECT conversation_id INTO cid FROM public.messages WHERE id=NEW.message_id;
 IF cid IS NULL OR NEW.bucket_id <> 'chat-attachments' OR split_part(NEW.storage_path,'/',1) <> cid::text OR split_part(NEW.storage_path,'/',2) <> NEW.message_id::text THEN RAISE EXCEPTION 'Invalid attachment path'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_cube_attachment BEFORE INSERT ON public.message_attachments FOR EACH ROW EXECUTE FUNCTION public.validate_cube_attachment();
DROP POLICY "Members record own delivery" ON public.message_reads;
