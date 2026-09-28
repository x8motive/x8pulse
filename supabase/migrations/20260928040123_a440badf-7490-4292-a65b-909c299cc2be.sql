ALTER TABLE public.conversations
  ADD COLUMN is_group boolean NOT NULL DEFAULT false,
  ADD COLUMN name text,
  ADD COLUMN created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;
ALTER TABLE public.conversations ADD CONSTRAINT conversations_name_len CHECK (name IS NULL OR char_length(name) BETWEEN 1 AND 60);