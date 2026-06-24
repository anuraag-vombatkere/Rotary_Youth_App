-- Migration 000023: Project Showcase feature
-- Apply in the Supabase SQL Editor.
--
-- IMPORTANT — after applying this migration you must also:
-- 1. Go to Supabase Dashboard → Storage → New bucket
-- 2. Name it exactly: project-media
-- 3. Set it to PUBLIC (so media URLs are accessible to authenticated users)
-- 4. Add storage policies via the Supabase Dashboard → Storage → project-media → Policies:
--
--    Policy 1 — SELECT (all authenticated users can view any object):
--      Name: "Public read project media"
--      Operation: SELECT
--      Role: authenticated
--      USING: true
--
--    Policy 2 — INSERT (BOD can upload to their club folder):
--      Name: "BOD can upload project media"
--      Operation: INSERT
--      Role: authenticated
--      WITH CHECK: (storage.foldername(name))[1] = (
--        SELECT id::text FROM public.profiles WHERE id = auth.uid() LIMIT 1
--        ... or simpler: bucket_id = 'project-media' (and rely on app-layer club validation)
--      )
--      Simplest: WITH CHECK: true  (rely on DB-level RLS for project_media table)
--
--    Policy 3 — DELETE:
--      Name: "BOD can delete project media objects"
--      Operation: DELETE
--      Role: authenticated
--      USING: true  (rely on DB-level project_media DELETE RLS)

-- ─────────────────────────────────────────────────────────────────
-- 1. Enum
-- ─────────────────────────────────────────────────────────────────
CREATE TYPE public.project_status AS ENUM ('ongoing', 'completed');

-- ─────────────────────────────────────────────────────────────────
-- 2. Projects table
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.projects (
  id                 UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  title              TEXT        NOT NULL,
  description        TEXT        NOT NULL DEFAULT '',
  beneficiary_details TEXT       NOT NULL DEFAULT '',
  status             public.project_status NOT NULL DEFAULT 'ongoing',
  volunteers_count   INTEGER     NOT NULL DEFAULT 0,
  hours_contributed  NUMERIC     NOT NULL DEFAULT 0,
  beneficiaries_count INTEGER    NOT NULL DEFAULT 0,
  club_id            UUID        NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  created_by         UUID        NOT NULL REFERENCES public.profiles(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────────────────────────────
-- 3. Project media table
-- storage_path stores the object path inside the 'project-media' bucket
-- e.g. "{club_id}/{project_id}/filename.jpg"
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.project_media (
  id            UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id    UUID        NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  storage_path  TEXT        NOT NULL,
  media_type    TEXT        NOT NULL CHECK (media_type IN ('image', 'video')),
  display_order INTEGER     NOT NULL DEFAULT 0,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─────────────────────────────────────────────────────────────────
-- 4. Enable RLS
-- ─────────────────────────────────────────────────────────────────
ALTER TABLE public.projects     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_media ENABLE ROW LEVEL SECURITY;

-- ─────────────────────────────────────────────────────────────────
-- 5. Projects policies
-- ─────────────────────────────────────────────────────────────────

-- All authenticated users can read every project
CREATE POLICY "projects_select_all"
  ON public.projects FOR SELECT
  TO authenticated
  USING (true);

-- BOD can create projects for their own club
CREATE POLICY "projects_insert_bod"
  ON public.projects FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() = 'bod'
    AND club_id = public.get_my_club_id()
    AND created_by = auth.uid()
  );

-- BOD can update their club's projects
CREATE POLICY "projects_update_bod"
  ON public.projects FOR UPDATE
  TO authenticated
  USING (
    public.get_my_role() = 'bod'
    AND club_id = public.get_my_club_id()
  );

-- BOD can delete their club's projects
CREATE POLICY "projects_delete_bod"
  ON public.projects FOR DELETE
  TO authenticated
  USING (
    public.get_my_role() = 'bod'
    AND club_id = public.get_my_club_id()
  );

-- Advisor and Rotarian can delete any project (moderation)
CREATE POLICY "projects_delete_moderators"
  ON public.projects FOR DELETE
  TO authenticated
  USING (
    public.get_my_role() IN ('advisor', 'rotarian')
  );

-- ─────────────────────────────────────────────────────────────────
-- 6. Project media policies
-- ─────────────────────────────────────────────────────────────────

CREATE POLICY "project_media_select_all"
  ON public.project_media FOR SELECT
  TO authenticated
  USING (true);

-- BOD can insert media for their club's projects
CREATE POLICY "project_media_insert_bod"
  ON public.project_media FOR INSERT
  TO authenticated
  WITH CHECK (
    public.get_my_role() = 'bod'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id
        AND p.club_id = public.get_my_club_id()
    )
  );

-- BOD can delete media for their club's projects
CREATE POLICY "project_media_delete_bod"
  ON public.project_media FOR DELETE
  TO authenticated
  USING (
    public.get_my_role() = 'bod'
    AND EXISTS (
      SELECT 1 FROM public.projects p
      WHERE p.id = project_id
        AND p.club_id = public.get_my_club_id()
    )
  );

-- ─────────────────────────────────────────────────────────────────
-- 7. updated_at trigger
-- ─────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
