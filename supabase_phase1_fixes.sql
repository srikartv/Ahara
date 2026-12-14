-- Run this once in your Supabase SQL Editor so "Delete Account"
-- also removes the login record from auth.users (no Edge Function required!)
-- Also ensures RLS DELETE policies exist on user tables.

CREATE OR REPLACE FUNCTION public.delete_user()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.food_logs WHERE user_id = auth.uid();
  DELETE FROM public.activity_logs WHERE user_id = auth.uid();
  DELETE FROM public.user_profiles WHERE id = auth.uid();
  DELETE FROM auth.users WHERE id = auth.uid();
$$;

REVOKE ALL ON FUNCTION public.delete_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user() TO authenticated;

-- Ensure users have permission to delete/update their own logs if not already set:
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'food_logs' AND policyname = 'Users can delete own food logs'
  ) THEN
    CREATE POLICY "Users can delete own food logs"
      ON public.food_logs FOR DELETE
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'activity_logs' AND policyname = 'Users can update own activity logs'
  ) THEN
    CREATE POLICY "Users can update own activity logs"
      ON public.activity_logs FOR UPDATE
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'activity_logs' AND policyname = 'Users can delete own activity logs'
  ) THEN
    CREATE POLICY "Users can delete own activity logs"
      ON public.activity_logs FOR DELETE
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'user_profiles' AND policyname = 'Users can delete own profile'
  ) THEN
    CREATE POLICY "Users can delete own profile"
      ON public.user_profiles FOR DELETE
      USING (auth.uid() = id);
  END IF;
END $$;
