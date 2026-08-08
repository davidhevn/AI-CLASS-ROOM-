-- Auto-create public.profiles when a user signs up (InsForge auth.users).
-- InsForge stores display name in auth.users.profile JSONB, not raw_user_meta_data.
-- New accounts are always students; teacher/admin promotion is an explicit admin op.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  display_name TEXT;
BEGIN
  display_name := COALESCE(
    NULLIF(NEW.profile->>'name', ''),
    NULLIF(NEW.profile->>'full_name', ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'User'
  );

  INSERT INTO public.profiles (id, full_name, role, email)
  VALUES (NEW.id, display_name, 'student', NEW.email)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill orphaned auth users that never received a profile row.
INSERT INTO public.profiles (id, full_name, role, email)
SELECT
  u.id,
  COALESCE(
    NULLIF(u.profile->>'name', ''),
    NULLIF(u.profile->>'full_name', ''),
    NULLIF(split_part(COALESCE(u.email, ''), '@', 1), ''),
    'User'
  ),
  'student',
  u.email
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL;
