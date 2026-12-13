DROP POLICY "Owners and recipients read result cards" ON public.shared_results;
CREATE POLICY "Owners and recipients read result cards" ON public.shared_results FOR SELECT TO authenticated USING (owner_id = (select auth.uid()) OR EXISTS (SELECT 1 FROM public.messages m WHERE m.shared_result_id = shared_results.id AND m.deleted_at IS NULL AND public.can_read_conversation(m.conversation_id, (select auth.uid()))));
CREATE OR REPLACE FUNCTION public.can_access_chat_file(_name TEXT, _user_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT EXISTS (SELECT 1 FROM public.message_attachments a JOIN public.messages m ON m.id=a.message_id WHERE a.storage_path=_name AND a.bucket_id='chat-attachments' AND m.deleted_at IS NULL AND public.is_conversation_member(m.conversation_id,_user_id));
$$;
DROP POLICY "Participants read attachments" ON public.message_attachments;
CREATE POLICY "Participants read attachments" ON public.message_attachments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.messages m WHERE m.id=message_id AND m.deleted_at IS NULL AND public.is_conversation_member(m.conversation_id,(select auth.uid()))));