-- Run this in Supabase SQL Editor.
alter table applications add column if not exists staff_note text;
alter table applications add column if not exists decided_by text;
alter table applications add column if not exists decided_at timestamptz;
