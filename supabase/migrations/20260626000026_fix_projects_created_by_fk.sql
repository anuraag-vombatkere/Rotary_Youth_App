-- Migration 000026 — Fix projects.created_by FK to cascade on profile deletion
--
-- The original projects table was created with:
--   created_by UUID NOT NULL REFERENCES public.profiles(id)
-- with no ON DELETE behaviour, causing account deletion to fail with a FK
-- violation when the user has project records.
--
-- This migration drops and recreates the FK with ON DELETE CASCADE so that
-- deleting a profile (via the delete-account Edge Function) automatically
-- removes that user's projects (and their media rows, which already cascade
-- from projects via project_media.project_id → projects.id ON DELETE CASCADE).

ALTER TABLE public.projects
  DROP CONSTRAINT IF EXISTS projects_created_by_fkey;

ALTER TABLE public.projects
  ADD CONSTRAINT projects_created_by_fkey
    FOREIGN KEY (created_by)
    REFERENCES public.profiles(id)
    ON DELETE CASCADE;
