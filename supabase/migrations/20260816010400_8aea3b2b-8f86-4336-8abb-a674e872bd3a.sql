DROP POLICY IF EXISTS "Authenticated can read chat photos" ON storage.objects;

CREATE POLICY "Conversation members read chat photos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'chat-photos'
  AND (storage.foldername(name))[1] IS NOT NULL
  AND (storage.foldername(name))[2] IS NOT NULL
  AND public.is_conversation_member(((storage.foldername(name))[2])::uuid, auth.uid())
);