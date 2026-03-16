
ALTER TABLE public.diary_entries 
ADD COLUMN IF NOT EXISTS entry_type text NOT NULL DEFAULT 'note',
ADD COLUMN IF NOT EXISTS completed boolean NOT NULL DEFAULT false;
