
-- 1) SECURITY DEFINER functions: tighten grants
ALTER FUNCTION public.touch_updated_at() SECURITY INVOKER;
REVOKE ALL ON FUNCTION public.touch_updated_at() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.accept_shared_debt(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.accept_shared_debt(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_shared_debt_by_token(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_debt_by_token(uuid) TO anon, authenticated;

-- 2) Audio storage objects: owner-scoped policies
DROP POLICY IF EXISTS "Authenticated upload audio" ON storage.objects;
DROP POLICY IF EXISTS "Public read audio" ON storage.objects;
DROP POLICY IF EXISTS "Anyone read audio" ON storage.objects;
DROP POLICY IF EXISTS "Public audio read" ON storage.objects;
DROP POLICY IF EXISTS "Audio public read" ON storage.objects;

CREATE POLICY "Users read own audio"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'audio' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users upload own audio"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'audio' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users update own audio"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'audio' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'audio' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Users delete own audio"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'audio' AND (storage.foldername(name))[1] = auth.uid()::text);

-- 3) notification_logs: explicitly deny client writes (service_role bypasses RLS)
DROP POLICY IF EXISTS "No client inserts to notification_logs" ON public.notification_logs;
CREATE POLICY "No client inserts to notification_logs"
ON public.notification_logs FOR INSERT TO authenticated
WITH CHECK (false);

DROP POLICY IF EXISTS "No client updates to notification_logs" ON public.notification_logs;
CREATE POLICY "No client updates to notification_logs"
ON public.notification_logs FOR UPDATE TO authenticated
USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "No client deletes to notification_logs" ON public.notification_logs;
CREATE POLICY "No client deletes to notification_logs"
ON public.notification_logs FOR DELETE TO authenticated
USING (false);
