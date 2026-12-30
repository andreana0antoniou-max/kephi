-- Migration: let each person delete (hide) a booking just for themselves.
-- The other person still sees it. Safe to run more than once.
-- Run this in your Supabase project's SQL Editor BEFORE the matching code is pushed.

create table if not exists booking_hidden (
  booking_request_id uuid not null references booking_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (booking_request_id, user_id)
);

alter table booking_hidden enable row level security;

drop policy if exists "Users can see what they have hidden" on booking_hidden;
create policy "Users can see what they have hidden"
  on booking_hidden for select
  using (user_id = auth.uid());

drop policy if exists "Participants can hide a booking for themselves" on booking_hidden;
create policy "Participants can hide a booking for themselves"
  on booking_hidden for insert
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from booking_requests br
      where br.id = booking_hidden.booking_request_id
        and (br.parent_id = auth.uid() or br.entertainer_id = auth.uid())
    )
  );
-- No update/delete policies: the server (service role) un-hides a booking when
-- the other person sends a new message on it, so nothing is silently lost.
