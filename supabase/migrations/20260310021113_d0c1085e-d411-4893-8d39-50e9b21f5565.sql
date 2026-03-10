
-- Add missing columns to habits
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS weekdays jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS month_days jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS schedule_type text NOT NULL DEFAULT 'daily';
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS repeat_count integer NOT NULL DEFAULT 1;
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS completed_dates jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.habits ADD COLUMN IF NOT EXISTS category_id text DEFAULT '';

-- Add missing column to debts
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS paid_amount numeric NOT NULL DEFAULT 0;
ALTER TABLE public.debts ADD COLUMN IF NOT EXISTS total_amount numeric NOT NULL DEFAULT 0;
