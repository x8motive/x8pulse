CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view their own role"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  );
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

INSERT INTO public.user_roles (user_id, role)
VALUES ('ededdb01-fc37-401e-805b-0105b28e1b9e', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;

CREATE TABLE public.profile_badges (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_label text NOT NULL CHECK (char_length(badge_label) BETWEEN 1 AND 32)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_badges TO authenticated;
GRANT ALL ON public.profile_badges TO service_role;
ALTER TABLE public.profile_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated users can view profile badges"
  ON public.profile_badges
  FOR SELECT
  TO authenticated
  USING (true);
CREATE POLICY "Admins can assign profile badges"
  ON public.profile_badges
  FOR INSERT
  TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins can update profile badges"
  ON public.profile_badges
  FOR UPDATE
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins can remove profile badges"
  ON public.profile_badges
  FOR DELETE
  TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));