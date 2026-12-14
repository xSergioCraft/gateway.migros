-- Run this in Supabase SQL Editor (same project as everything else).
-- Adds the staff-editable loading screen. Safe to re-run.

-- 1) One row that holds the whole loading screen configuration (colors,
--    background, logo, notes, tips, owners...). Empty = Migros defaults.
create table if not exists loading_screen_settings (
  id boolean primary key default true,
  config jsonb not null default '{}'::jsonb,
  updated_by text,
  updated_at timestamptz not null default now(),
  constraint loading_screen_single_row check (id = true)
);
insert into loading_screen_settings (id) values (true) on conflict (id) do nothing;

-- 2) Public bucket for the images / videos staff upload from the panel.
--    Files are written through short-lived signed upload URLs that only the
--    server can mint (after checking the staff permission), and read publicly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'loading-screen', 'loading-screen', true, 52428800,
  array['image/png','image/jpeg','image/webp','image/gif','image/avif','image/svg+xml','video/mp4','video/webm']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
