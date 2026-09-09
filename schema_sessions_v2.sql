-- Run this in Supabase SQL Editor.

-- Manual status override: when set, this wins over the automatic
-- time-based status (except "cancelled", which stays a separate flag since
-- it already has its own cancel/reinstate actions). NULL = automatic.
alter table sessions add column if not exists status_override text
  check (status_override in ('scheduled', 'in_progress', 'completed'));

-- Recurring sessions: a template that auto-generates real "sessions" rows
-- on a weekly cadence (e.g. "every Monday at 07:00").
create table if not exists session_recurrences (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('training', 'shift', 'event', 'promotional_shift')),
  title text not null,
  host_username text not null,
  co_hosts jsonb not null default '[]',
  day_of_week int not null check (day_of_week between 0 and 6), -- 0 = Sunday ... 6 = Saturday (JS Date.getDay())
  time_of_day text not null, -- "HH:MM", interpreted in UTC - see README
  duration_minutes int not null default 60,
  capacity int,
  active boolean not null default true,
  created_by text,
  created_at timestamptz not null default now()
);

-- Tags which recurrence generated a given session, and prevents generating
-- the same week's occurrence twice.
alter table sessions add column if not exists recurrence_id uuid references session_recurrences(id) on delete set null;
create unique index if not exists idx_sessions_recurrence_occurrence on sessions (recurrence_id, starts_at) where recurrence_id is not null;
