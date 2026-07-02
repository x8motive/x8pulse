ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_seen TIMESTAMPTZ NOT NULL DEFAULT now();
CREATE INDEX IF NOT EXISTS profiles_last_seen_idx ON public.profiles (last_seen);
ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;