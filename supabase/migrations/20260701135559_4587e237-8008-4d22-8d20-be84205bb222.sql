
-- 1. Tighten conversation_members INSERT
DROP POLICY IF EXISTS "Authenticated insert members" ON public.conversation_members;
CREATE POLICY "Members add self to existing conversation"
  ON public.conversation_members
  FOR INSERT
  TO authenticated
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_conversation_member(conversation_id, auth.uid())
  );

-- 2. Tighten conversations INSERT (server RPC uses SECURITY DEFINER, bypasses RLS)
DROP POLICY IF EXISTS "Authenticated create conversations" ON public.conversations;
CREATE POLICY "Direct conversation insert disabled"
  ON public.conversations
  FOR INSERT
  TO authenticated
  WITH CHECK (false);

-- 3. Restrict avatar SELECT to owner + users sharing a conversation
DROP POLICY IF EXISTS "Avatars viewable by authenticated" ON storage.objects;
CREATE POLICY "Avatars viewable by owner and conversation partners"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (auth.uid())::text = (storage.foldername(name))[1]
      OR EXISTS (
        SELECT 1
        FROM public.conversation_members cm1
        JOIN public.conversation_members cm2
          ON cm1.conversation_id = cm2.conversation_id
        WHERE cm1.user_id = auth.uid()
          AND cm2.user_id::text = (storage.foldername(name))[1]
      )
    )
  );

-- 4. Revoke EXECUTE on SECURITY DEFINER helpers/triggers from public roles
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.bump_conversation_on_message() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_conversation_member(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_conversation_read(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_conversation_read(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_or_create_direct_conversation(uuid) TO authenticated;
