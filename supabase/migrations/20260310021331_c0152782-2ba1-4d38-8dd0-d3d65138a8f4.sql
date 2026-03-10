
-- Add unique constraint for upsert on words
ALTER TABLE public.words ADD CONSTRAINT words_user_id_word_unique UNIQUE (user_id, word);
