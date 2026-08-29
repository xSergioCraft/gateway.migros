-- Run this in Supabase SQL Editor.

create table if not exists application_blacklist (
  id uuid primary key default gen_random_uuid(),
  match_type text not null check (match_type in ('role', 'username')),
  match_value text not null,
  scope text not null default 'all' check (scope in ('all', 'specific')),
  form_slugs jsonb not null default '[]', -- only used when scope = 'specific'
  created_by text,
  created_at timestamptz not null default now()
);
