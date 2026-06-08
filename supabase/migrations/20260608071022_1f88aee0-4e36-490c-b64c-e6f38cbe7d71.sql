
-- Telegram fields on user_settings
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS telegram_id BIGINT,
  ADD COLUMN IF NOT EXISTS telegram_connected BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS telegram_link_code TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS user_settings_telegram_link_code_key
  ON public.user_settings(telegram_link_code) WHERE telegram_link_code IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS user_settings_telegram_id_key
  ON public.user_settings(telegram_id) WHERE telegram_id IS NOT NULL;

-- Telegram flag on habits
ALTER TABLE public.habits
  ADD COLUMN IF NOT EXISTS telegram_notifications_enabled BOOLEAN NOT NULL DEFAULT false;

-- Idempotency table for incoming Telegram updates
CREATE TABLE IF NOT EXISTS public.telegram_updates (
  update_id BIGINT PRIMARY KEY,
  chat_id BIGINT,
  raw JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.telegram_updates TO service_role;
ALTER TABLE public.telegram_updates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service role manages telegram_updates"
  ON public.telegram_updates FOR ALL
  USING (false) WITH CHECK (false);

-- Mind Map templates (public, readable by all authenticated users)
CREATE TABLE IF NOT EXISTS public.mindmap_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  name_en TEXT,
  description TEXT,
  category TEXT,
  structure JSONB NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mindmap_templates TO authenticated, anon;
GRANT ALL ON public.mindmap_templates TO service_role;
ALTER TABLE public.mindmap_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Templates are readable by everyone"
  ON public.mindmap_templates FOR SELECT
  USING (true);

-- Seed templates
INSERT INTO public.mindmap_templates (name, name_en, category, structure, sort_order) VALUES
('Бизнес','Business','business',
 '["Продукт","Продажи","Маркетинг","Финансы","Клиенты","Масштабирование"]'::jsonb, 1),
('Интернет-магазин','E-commerce','business',
 '["Товар","Поставщики","Контент","Реклама","Продажи","Доставка"]'::jsonb, 2),
('Финансы','Finance','finance',
 '["Доходы","Расходы","Долги","Накопления","Цели"]'::jsonb, 3),
('Контент','Content','content',
 '["Идеи","Сценарии","Съемка","Монтаж","Публикация","Аналитика"]'::jsonb, 4),
('Саморазвитие','Self-development','personal',
 '["Книги","Навыки","Привычки","Цели","Результаты"]'::jsonb, 5),
('Изучение языка','Language learning','education',
 '["Слова","Грамматика","Аудирование","Чтение","Практика"]'::jsonb, 6),
('Цель','Goal','personal',
 '["План","Ресурсы","Препятствия","Сроки","Результат"]'::jsonb, 7)
ON CONFLICT DO NOTHING;
