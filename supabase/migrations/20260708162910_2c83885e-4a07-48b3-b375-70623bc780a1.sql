
CREATE TABLE public.english_daily_lessons (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  day_number INT NOT NULL,
  level TEXT NOT NULL,
  lesson_type TEXT NOT NULL,
  title TEXT NOT NULL,
  topic TEXT,
  content TEXT,
  words JSONB DEFAULT '[]'::jsonb,
  grammar TEXT,
  exercise TEXT,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, day_number)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.english_daily_lessons TO authenticated;
GRANT ALL ON public.english_daily_lessons TO service_role;

ALTER TABLE public.english_daily_lessons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own english lessons"
  ON public.english_daily_lessons FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER english_daily_lessons_touch
  BEFORE UPDATE ON public.english_daily_lessons
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_english_daily_lessons_user_day ON public.english_daily_lessons(user_id, day_number);
