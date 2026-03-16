
CREATE TABLE public.daily_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  quote text NOT NULL,
  author text,
  category text DEFAULT 'discipline',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.daily_quotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read quotes"
ON public.daily_quotes
FOR SELECT
TO authenticated
USING (true);
