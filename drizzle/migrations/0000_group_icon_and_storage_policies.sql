-- Group icon column on conversations
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS icon_url text;

-- Storage policies for the group-icons bucket (bucket created via storage tool)
DROP POLICY IF EXISTS "Members upload group icons" ON storage.objects;
CREATE POLICY "Members upload group icons"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'group-icons'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
  );

DROP POLICY IF EXISTS "Members delete own group icon uploads" ON storage.objects;
CREATE POLICY "Members delete own group icon uploads"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'group-icons'
    AND (storage.foldername(name))[1] IS NOT NULL
    AND public.is_conversation_member(((storage.foldername(name))[1])::uuid, auth.uid())
    AND (storage.foldername(name))[2] = auth.uid()::text
  );

COMMENT ON COLUMN public.conversations.icon_url IS 'Public URL of the group icon in the group-icons bucket; members manage it.';
