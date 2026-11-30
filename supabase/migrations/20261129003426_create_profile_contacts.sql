-- Each student's contact info (Instagram, Discord, phone).
-- Private only the student can see or edit their own row.
-- (A later migration will let accepted friends read it too.)
create table public.profile_contacts (
  id         uuid primary key references public.profiles (id) on delete cascade,
  instagram  text,
  discord    text,
  phone      text,
    snapchat   text,
  updated_at timestamptz not null default now()
);

alter table public.profile_contacts enable row level security;

create policy "Students can read their own contacts"
  on public.profile_contacts for select
  to authenticated
  using (auth.uid() = id);

create policy "Students can add their own contacts"
  on public.profile_contacts for insert
  to authenticated
  with check (auth.uid() = id);

create policy "Students can update their own contacts"
  on public.profile_contacts for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);