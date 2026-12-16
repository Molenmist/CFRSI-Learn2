-- Run once in the Supabase SQL editor, AFTER `prisma migrate` has created the tables (and again after adding tables).
-- Supabase exposes tables in the public schema through its REST API to anyone holding the public "anon" key. This app
-- never uses that API: it connects straight to Postgres as a privileged role, which ignores RLS. Enabling RLS with no
-- policies therefore locks the REST API out of every table without affecting the app.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
END $$;
