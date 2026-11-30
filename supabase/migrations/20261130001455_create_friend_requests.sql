-- Friend requests between students. One row per pair.
create table public.friend_requests (
  sender_id   uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at  timestamptz not null default now(),
  primary key (sender_id, receiver_id),
  check (sender_id <> receiver_id)              -- can't friend yourself
);

alter table public.friend_requests enable row level security;

-- You can see requests you sent or received
create policy "See your own requests"
  on public.friend_requests for select
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- You can only send requests as yourself, and they start as pending
create policy "Send requests as yourself"
  on public.friend_requests for insert
  to authenticated
  with check (auth.uid() = sender_id and status = 'pending');

-- Only the receiver can accept
create policy "Receiver can accept"
  on public.friend_requests for update
  to authenticated
  using (auth.uid() = receiver_id)
  with check (status = 'accepted');

-- Either person can remove it (decline, cancel, or unfriend)
create policy "Either person can remove"
  on public.friend_requests for delete
  to authenticated
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

-- Step 5 of the flow: accepted friends can read each other's contact info
create policy "Accepted friends can read contacts"
  on public.profile_contacts for select
  to authenticated
  using (
    exists (
      select 1 from public.friend_requests f
      where f.status = 'accepted'
        and (
          (f.sender_id = auth.uid() and f.receiver_id = profile_contacts.id)
          or (f.receiver_id = auth.uid() and f.sender_id = profile_contacts.id)
        )
    )
  );