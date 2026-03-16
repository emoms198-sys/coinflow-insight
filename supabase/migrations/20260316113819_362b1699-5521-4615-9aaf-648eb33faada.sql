-- Create word_examples table
CREATE TABLE public.word_examples (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  word_id uuid REFERENCES public.words(id) ON DELETE CASCADE,
  sentence text NOT NULL,
  translation text NOT NULL DEFAULT '',
  tense_type text NOT NULL DEFAULT 'present',
  audio_url text DEFAULT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.word_examples ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view word examples" ON public.word_examples
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.words WHERE words.id = word_examples.word_id AND words.user_id = auth.uid())
  );

CREATE POLICY "Users can insert word examples" ON public.word_examples
  FOR INSERT TO authenticated WITH CHECK (
    EXISTS (SELECT 1 FROM public.words WHERE words.id = word_examples.word_id AND words.user_id = auth.uid())
  );

CREATE POLICY "Users can update word examples" ON public.word_examples
  FOR UPDATE TO authenticated USING (
    EXISTS (SELECT 1 FROM public.words WHERE words.id = word_examples.word_id AND words.user_id = auth.uid())
  );

CREATE POLICY "Users can delete word examples" ON public.word_examples
  FOR DELETE TO authenticated USING (
    EXISTS (SELECT 1 FROM public.words WHERE words.id = word_examples.word_id AND words.user_id = auth.uid())
  );