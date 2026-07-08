ALTER TABLE public.user_settings REPLICA IDENTITY FULL;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.user_settings;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;