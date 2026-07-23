-- Run this in Supabase SQL Editor (same project as everything else).

create table if not exists sessions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('training','shift','event','promotional_shift')),
  title text not null,
  host_username text not null,
  co_hosts jsonb not null default '[]', -- array of usernames
  starts_at timestamptz not null,
  duration_minutes int not null default 60,
  capacity int, -- null = unlimited
  cancelled boolean not null default false,
  created_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists session_rsvps (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (session_id, user_id)
);

create index if not exists idx_sessions_starts_at on sessions (starts_at);
create index if not exists idx_rsvps_session on session_rsvps (session_id);

-- Reminder: after running this, set an EXTERNAL_API_KEY environment variable
-- in Vercel (any long random string) — Discord (BotGhost) and Roblox will need
-- to send it to read the schedule. See README.md, section 7.
