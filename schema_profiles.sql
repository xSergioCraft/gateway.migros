-- Run this in Supabase SQL Editor (same project as everything else).
-- Adds Discord-style profiles, badges and profile moderation. Safe to re-run.

-- 1) Profile data lives next to the account.
--    profile     = what the user customises (bio, banner, pronouns, status...)
--    profile_mod = what staff applied (locked fields, hidden profile, reasons)
alter table users add column if not exists profile jsonb not null default '{}'::jsonb;
alter table users add column if not exists profile_mod jsonb not null default '{}'::jsonb;
alter table users add column if not exists last_seen_at timestamptz;
-- Last Roblox group role we saw for this person. Used when Roblox rate-limits us,
-- so staff don't get a random "Not authorized".
alter table users add column if not exists group_role text;
alter table users add column if not exists group_role_at timestamptz;

-- 2) Badge catalog. `display` decides how it renders: just the icon, just a
--    text tag, or both. `icon` is an emoji OR the URL of an uploaded image.
create table if not exists badges (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name text not null,
  description text not null default '',
  icon text not null default '',
  color text not null default '#E2A63B',
  display text not null default 'both' check (display in ('icon','tag','both')),
  sort_order int not null default 100,
  created_by text,
  created_at timestamptz not null default now()
);

-- 3) Who has which badge.
create table if not exists user_badges (
  user_id uuid not null references users(id) on delete cascade,
  badge_id uuid not null references badges(id) on delete cascade,
  awarded_by text,
  note text,
  awarded_at timestamptz not null default now(),
  primary key (user_id, badge_id)
);
create index if not exists user_badges_user_idx on user_badges (user_id);

-- 4) Starter badges (edit / delete them from Staff panel -> Accounts -> Badges).
insert into badges (slug, name, description, icon, color, display, sort_order) values
  ('founder',        'Founder',         'Helped build Migros Corporation.',          '👑', '#E2A63B', 'both', 10),
  ('staff',          'Staff',           'Part of the Migros Corporation staff team.', '🛡️', '#2F6FDB', 'both', 20),
  ('session-host',   'Session Host',    'Hosts shifts, trainings and events.',        '🎙️', '#2F8F6C', 'both', 30),
  ('early-member',   'Early Member',    'Joined the Gateway in its first weeks.',     '🌱', '#7A9A3A', 'icon', 40),
  ('employee-month', 'Employee of the Month', 'Recognised for outstanding work.',     '⭐', '#D98A1C', 'both', 50)
on conflict (slug) do nothing;

-- 5) Public bucket for profile pictures, banners and image badges.
--    Files are written through short-lived signed upload URLs minted by the
--    server (after it checks moderation locks), and read publicly.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'profile-media', 'profile-media', true, 8388608,
  array['image/png','image/jpeg','image/webp','image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Handy manual queries (optional - the Staff panel does the same thing):
--
-- Give a badge to someone:
--   insert into user_badges (user_id, badge_id, awarded_by)
--   select u.id, b.id, 'manual' from users u, badges b
--   where u.roblox_username = 'SomeUsername' and b.slug = 'staff'
--   on conflict do nothing;
--
-- Take it away:
--   delete from user_badges where
--     user_id = (select id from users where roblox_username = 'SomeUsername') and
--     badge_id = (select id from badges where slug = 'staff');
-- ---------------------------------------------------------------------------
