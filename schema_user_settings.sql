-- Run this in Supabase SQL Editor (additive migration, safe to re-run).
-- Per-user preferences: theme, density, schedule display, Discord notification toggles, etc.
alter table users add column if not exists settings jsonb not null default '{}'::jsonb;
