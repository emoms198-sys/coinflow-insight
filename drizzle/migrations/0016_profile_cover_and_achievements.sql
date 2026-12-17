ALTER TABLE public.profiles
  ADD COLUMN cover_id text CHECK (cover_id IS NULL OR cover_id ~ '^[a-z0-9-]{1,40}$');

CREATE TABLE public.user_achievements (
  user_id uuid NOT NULL DEFAULT auth.uid(),
  achievement_id text NOT NULL CHECK (achievement_id ~ '^[a-z0-9_]{1,40}$'),
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

GRANT SELECT ON public.user_achievements TO authenticated;
GRANT INSERT (user_id, achievement_id) ON public.user_achievements TO authenticated;
GRANT ALL ON public.user_achievements TO service_role;

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view their own achievements" ON public.user_achievements
  FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users unlock their own achievements" ON public.user_achievements
  FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));