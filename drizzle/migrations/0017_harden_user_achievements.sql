REVOKE ALL ON public.user_achievements FROM anon, authenticated;
GRANT SELECT, INSERT ON public.user_achievements TO authenticated;

CREATE OR REPLACE FUNCTION public.stamp_user_achievement()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.unlocked_at := now();
  IF auth.uid() IS NOT NULL THEN
    NEW.user_id := auth.uid();
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER stamp_user_achievement
BEFORE INSERT ON public.user_achievements
FOR EACH ROW EXECUTE FUNCTION public.stamp_user_achievement();