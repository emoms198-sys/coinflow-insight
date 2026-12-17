ALTER TABLE public.chat_messages ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'::jsonb;
CREATE POLICY "Users can update own messages" ON public.chat_messages FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
GRANT UPDATE ON public.chat_messages TO authenticated;

CREATE TABLE public.ai_requests (
  user_id uuid NOT NULL,
  request_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'running' CHECK (status IN ('running','done','failed')),
  response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, request_id)
);
CREATE INDEX ai_requests_user_created_idx ON public.ai_requests (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.ai_requests TO authenticated;
GRANT ALL ON public.ai_requests TO service_role;
ALTER TABLE public.ai_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own ai requests select" ON public.ai_requests FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own ai requests insert" ON public.ai_requests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own ai requests update" ON public.ai_requests FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.ai_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  request_id uuid,
  tool text NOT NULL,
  args jsonb NOT NULL DEFAULT '{}'::jsonb,
  risk text NOT NULL CHECK (risk IN ('write','confirm')),
  status text NOT NULL CHECK (status IN ('done','failed','pending','rejected','undone')),
  summary text NOT NULL DEFAULT '',
  card jsonb,
  undo jsonb,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_actions_user_created_idx ON public.ai_actions (user_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.ai_actions TO authenticated;
GRANT ALL ON public.ai_actions TO service_role;
ALTER TABLE public.ai_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own ai actions select" ON public.ai_actions FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own ai actions insert" ON public.ai_actions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own ai actions update" ON public.ai_actions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.ai_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL DEFAULT 'preference' CHECK (kind IN ('preference','goal','schedule','instruction','fact','date')),
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_memory_user_idx ON public.ai_memory (user_id, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_memory TO authenticated;
GRANT ALL ON public.ai_memory TO service_role;
ALTER TABLE public.ai_memory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own ai memory" ON public.ai_memory FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.ai_settings (
  user_id uuid PRIMARY KEY,
  memory_enabled boolean NOT NULL DEFAULT true,
  auto_execute boolean NOT NULL DEFAULT true,
  proactive_hints boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.ai_settings TO authenticated;
GRANT ALL ON public.ai_settings TO service_role;
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own ai settings" ON public.ai_settings FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "AI voice owner read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'ai-voice' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "AI voice owner upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'ai-voice' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "AI voice owner delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'ai-voice' AND (storage.foldername(name))[1] = auth.uid()::text);