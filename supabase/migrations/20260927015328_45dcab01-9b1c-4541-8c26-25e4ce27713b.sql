DROP POLICY IF EXISTS "Profiles viewable by authenticated" ON public.profiles;

CREATE POLICY "View own profile and chat partners"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.conversation_members mine
    JOIN public.conversation_members theirs
      ON theirs.conversation_id = mine.conversation_id
    WHERE mine.user_id = auth.uid()
      AND theirs.user_id = profiles.id
  )
);

CREATE OR REPLACE FUNCTION public.search_profiles(_term text)
RETURNS TABLE (id uuid, username text, display_name text, avatar_url text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.username, p.display_name, p.avatar_url
  FROM public.profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.id <> auth.uid()
    AND p.username ILIKE '%' || left(_term, 50) || '%'
  ORDER BY p.username
  LIMIT 15;
$$;

REVOKE ALL ON FUNCTION public.search_profiles(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_profiles(text) TO authenticated;