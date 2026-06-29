create table if not exists public.event_feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  volunteer_id uuid not null references public.profiles(id) on delete cascade,
  learnings text not null default '',
  feedback text not null default '',
  created_at timestamptz not null default now(),
  unique(event_id, volunteer_id)
);

alter table public.event_feedback enable row level security;

create policy if not exists "Users can insert their own feedback"
  on public.event_feedback
  for insert
  to authenticated
  using (auth.uid() = volunteer_id)
  with check (auth.uid() = volunteer_id);

create policy if not exists "Users can read their own feedback"
  on public.event_feedback
  for select
  to authenticated
  using (auth.uid() = volunteer_id);

create policy if not exists "BOD and coordinators can read event feedback for their events"
  on public.event_feedback
  for select
  to authenticated
  using (
    exists (
      select 1 from public.events e
      where e.id = event_feedback.event_id
        and (
          e.host_club_id in (
            select club_id from public.profiles where id = auth.uid() and role in ('bod', 'advisor', 'rotarian')
          )
          or e.coordinator_id = auth.uid()
        )
    )
  );
