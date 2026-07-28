-- Run this in Supabase SQL Editor (same project as everything else).

-- Single-row settings table for maintenance mode.
create table if not exists maintenance_settings (
  id boolean primary key default true,
  enabled boolean not null default false,
  scheduled_start timestamptz,
  scheduled_end timestamptz,
  message text not null default 'We''ll be right back.',
  updated_by text,
  updated_at timestamptz not null default now(),
  constraint single_row check (id = true)
);
insert into maintenance_settings (id, enabled) values (true, false)
  on conflict (id) do nothing;

-- Discord DM notifications: an opt-in Discord User ID per account, a queue of
-- outbound messages for the bot to pick up, and a way to detect when a
-- session's status changes (started/ended) so we only notify once per change.
alter table users add column if not exists discord_user_id text;
alter table sessions add column if not exists last_notified_status text;

create table if not exists notification_queue (
  id uuid primary key default gen_random_uuid(),
  discord_user_id text not null,
  message text not null,
  sent boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notification_queue_sent on notification_queue (sent);
