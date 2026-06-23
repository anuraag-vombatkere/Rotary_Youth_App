-- Fix events.coordinator_id FK to SET NULL on profile delete
-- Without this, deleting a user who is assigned as coordinator on any event
-- causes a FK violation and the auth.admin.deleteUser() call fails.
ALTER TABLE public.events
  DROP CONSTRAINT events_coordinator_id_fkey,
  ADD CONSTRAINT events_coordinator_id_fkey
    FOREIGN KEY (coordinator_id)
    REFERENCES public.profiles(id)
    ON DELETE SET NULL;
