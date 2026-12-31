-- Run this in Supabase SQL Editor (same project as everything else).

create table if not exists loa_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  rank_at_time text,
  start_date date not null,
  end_date date not null,
  reason text not null,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  staff_note text,
  decided_by text,
  decided_at timestamptz,
  submitted_at timestamptz not null default now()
);
create index if not exists idx_loa_user on loa_requests (user_id);
