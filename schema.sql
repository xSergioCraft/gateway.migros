-- Run this once in Supabase: Dashboard -> SQL Editor -> New query -> Run

create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  roblox_id text unique not null,
  roblox_username text not null,
  password_hash text,
  force_password_change boolean not null default false,
  verified boolean not null default false,
  verification_code text,
  code_created_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  job_slug text not null,
  answers jsonb not null,
  status text not null default 'pending',
  submitted_at timestamptz not null default now(),
  unique (user_id, job_slug)
);

-- Row Level Security stays OFF here on purpose: this app never talks to Supabase
-- from the browser. Every query runs server-side in your Vercel functions using
-- the service role key, which bypasses RLS anyway. Do not expose that key to the client.
