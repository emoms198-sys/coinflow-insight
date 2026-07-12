-- Fix: Remove public read access to audio bucket
DROP POLICY IF EXISTS "Public read access for audio" ON storage.objects;

-- Fix: Restrict SECURITY DEFINER function execution to needed roles only
REVOKE EXECUTE ON FUNCTION public.get_shared_debt_by_token(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.accept_shared_debt(uuid) FROM PUBLIC, anon, authenticated;

-- get_shared_debt_by_token: only anon needs it to preview an invite via public link
GRANT EXECUTE ON FUNCTION public.get_shared_debt_by_token(uuid) TO anon;

-- accept_shared_debt: only authenticated users can accept an invite
GRANT EXECUTE ON FUNCTION public.accept_shared_debt(uuid) TO authenticated;