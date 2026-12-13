CREATE OR REPLACE FUNCTION public.transfer_conversation_ownership(_conversation_id UUID, _target_id UUID) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE uid uuid:=auth.uid();
BEGIN
 IF uid IS NULL OR public.conversation_role(_conversation_id,uid)<>'owner' OR NOT public.is_conversation_member(_conversation_id,_target_id) OR _target_id=uid THEN RAISE EXCEPTION 'Not allowed'; END IF;
 PERFORM 1 FROM public.conversations WHERE id=_conversation_id FOR UPDATE;
 UPDATE public.conversation_members SET role='admin' WHERE conversation_id=_conversation_id AND user_id=uid;
 UPDATE public.conversation_members SET role='owner' WHERE conversation_id=_conversation_id AND user_id=_target_id;
END $$;
CREATE OR REPLACE FUNCTION public.protect_cube_conversation_identity() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.type IS DISTINCT FROM OLD.type OR NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.direct_key IS DISTINCT FROM OLD.direct_key THEN RAISE EXCEPTION 'Conversation identity cannot be changed'; END IF;
 IF (NEW.invite_permission IS DISTINCT FROM OLD.invite_permission OR NEW.info_permission IS DISTINCT FROM OLD.info_permission OR NEW.is_public IS DISTINCT FROM OLD.is_public) AND auth.uid() IS NOT NULL AND public.conversation_role(OLD.id,auth.uid()) NOT IN ('owner','admin') THEN RAISE EXCEPTION 'Not allowed'; END IF;
 RETURN NEW;
END $$;