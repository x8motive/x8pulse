
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.messages ALTER COLUMN content DROP NOT NULL;

-- Allow authenticated users to upload to chat-photos under their own uid folder
CREATE POLICY "Users can upload own chat photos"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'chat-photos' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Authenticated can read chat photos"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'chat-photos');

CREATE POLICY "Users can delete own chat photos"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'chat-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
