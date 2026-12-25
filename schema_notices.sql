-- Run this in Supabase SQL Editor after schema.sql and schema_staff.sql.

create table if not exists notices (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  message text not null,
  audience text not null check (audience in ('everyone', 'roles', 'users', 'selected')),
  roles text[] not null default '{}',
  usernames text[] not null default '{}',
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists notice_reads (
  notice_id uuid not null references notices(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  acknowledged_at timestamptz not null default now(),
  primary key (notice_id, user_id)
);

create index if not exists notices_created_at_idx on notices(created_at);
