-- Run this in Supabase SQL Editor.

alter table sessions add column if not exists description text;

alter table sessions drop constraint if exists sessions_status_override_check;
alter table sessions add constraint sessions_status_override_check
  check (status_override in ('scheduled', 'in_progress', 'completed', 'delayed'));
