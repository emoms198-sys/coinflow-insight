
CREATE TABLE public.mind_map_nodes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note_id UUID REFERENCES public.diary_entries(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.mind_map_nodes(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  position_x DOUBLE PRECISION NOT NULL DEFAULT 0,
  position_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  is_root BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mind_map_nodes TO authenticated;
GRANT ALL ON public.mind_map_nodes TO service_role;

ALTER TABLE public.mind_map_nodes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own mind_map_nodes" ON public.mind_map_nodes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own mind_map_nodes" ON public.mind_map_nodes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own mind_map_nodes" ON public.mind_map_nodes FOR UPDATE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own mind_map_nodes" ON public.mind_map_nodes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX idx_mind_map_nodes_user ON public.mind_map_nodes(user_id);
CREATE INDEX idx_mind_map_nodes_note ON public.mind_map_nodes(note_id);
CREATE INDEX idx_mind_map_nodes_parent ON public.mind_map_nodes(parent_id);

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER mind_map_nodes_updated_at BEFORE UPDATE ON public.mind_map_nodes
FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
