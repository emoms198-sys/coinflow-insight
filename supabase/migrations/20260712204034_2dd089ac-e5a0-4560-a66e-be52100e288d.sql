
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Europe/Moscow';
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS reminder_time_utc TIME;

-- Backfill profile timezone from user_settings.timezone when profile exists
UPDATE public.profiles p
SET timezone = COALESCE(us.timezone, 'Europe/Moscow')
FROM public.user_settings us
WHERE us.user_id = p.id AND (p.timezone IS NULL OR p.timezone = 'Europe/Moscow');
