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
