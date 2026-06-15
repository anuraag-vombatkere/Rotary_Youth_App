-- Rotarians can approve (update) advisor and rotarian profiles
create policy "profiles: rotarian approve"
  on public.profiles for update to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and role in ('advisor', 'rotarian')
  )
  with check (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
  );

-- Rotarians can deny (delete) unapproved advisor and rotarian profiles
create policy "profiles: rotarian deny"
  on public.profiles for delete to authenticated
  using (
    public.is_approved()
    and public.get_my_role() = 'rotarian'
    and role in ('advisor', 'rotarian')
    and approved = false
  );
