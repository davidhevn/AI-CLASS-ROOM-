-- Promote verified teacher accounts for the NCKH pilot cohort.
-- Usage:
--   npx @insforge/cli db query "$(Get-Content scripts/promote_teacher.sql -Raw)"
-- Or replace emails below and run a single UPDATE.

UPDATE public.profiles
SET role = 'teacher'
WHERE email IN (
  'davidhoangem@gmail.com'
  -- ,'teacher2@ictu.edu.vn'
  -- ,'teacher3@ictu.edu.vn'
)
RETURNING id, email, role, full_name;
