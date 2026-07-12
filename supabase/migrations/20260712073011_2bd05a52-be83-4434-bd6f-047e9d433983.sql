REVOKE ALL ON FUNCTION public.get_shared_debt_by_token(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_shared_debt_by_token(uuid) TO anon, authenticated;