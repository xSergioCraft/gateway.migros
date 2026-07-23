-- Run this in Supabase SQL Editor AFTER schema.sql (this is an additive migration,
-- it does not touch your existing users/applications tables).

create table if not exists job_postings (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  dept text not null default '',
  location text not null default 'Migros Corporation Stores',
  pay text not null default 'Not Paid',
  job_type text not null default 'Full time',
  about text not null default '',
  signoff text not null default '',
  activity text not null default '',
  responsibilities jsonb not null default '[]',
  requirements jsonb not null default '[]',
  questions jsonb not null default '[]', -- [{ "id": "q1", "label": "..." }, ...]
  status text not null default 'draft' check (status in ('draft','open','closed','scheduled')),
  scheduled_open_at timestamptz,
  req_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists staff_whitelist (
  id uuid primary key default gen_random_uuid(),
  match_type text not null check (match_type in ('role','username')),
  match_value text not null,
  permission_level text not null check (permission_level in ('reviewer','manager','admin')),
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_username text,
  actor_roblox_id text,
  action text not null,
  target text,
  details jsonb,
  created_at timestamptz not null default now()
);

-- Migrate the job posting that used to be hardcoded in the app into the database,
-- so it shows up on the careers page exactly like before.
insert into job_postings (
  slug, title, dept, location, pay, job_type, about, signoff, activity,
  responsibilities, requirements, questions, status, req_count
) values (
  'public-affairs',
  'Migros Corporation Public Affairs Applications',
  'Public Affairs',
  'Migros Corporation Stores',
  'Not Paid',
  'Full time',
  'Migros Corporation is hiring new members for the Public Affairs department. We''re looking for responsible, level-headed people who care about the community and can handle sensitive cases with discretion. Successful applicants join the Corporate Team as Intern Corporate. Every application is reviewed in full before results are posted in #careers. Please don''t DM staff with questions — open a ticket in our communications server instead.',
  E'— Kaan34, Public Affairs Director · Kaan34@migros.net\n— Aylin_PA, Assistant Public Affairs Director · Aylin_PA@migros.net',
  '180 minutes and 1 (one) shift session per week.',
  '["Handle enquiries from staff and customers","Handle appeals (acquired at Senior Corporate and above)","Handle moderation, both in-game and in our communications server","Host store shifts","Handle support tickets"]',
  '["You must be at least 13 years of age.","You must not have any major previous moderation action.","You must be able to dedicate at least 3 hours in game a week.","You must be able to host or co-host at least one (1) shift in game a week.","You must be professional and mature.","You must be able to work in a team.","You should have previous experience with Roblox group management.","You should have some experience with admin permissions, both Roblox and Discord."]',
  '[{"id":"q1","label":"Why would you like to apply for this position?"},{"id":"q2","label":"What is your previous experience within Roblox groups?"},{"id":"q3","label":"What skills do you have which will help you in this position at Migros Corporation?"},{"id":"q4","label":"What makes us choose you, over other applicants?"},{"id":"q5","label":"How can you benefit Migros Corporation?"},{"id":"q6","label":"Give us an example of a time you have shown teamworking skills."},{"id":"q7","label":"Give us an example of a time you had a disagreement and how you overcame it, and what you learnt from it."}]',
  'open',
  8
) on conflict (slug) do nothing;

-- ⚠️ IMPORTANT: replace 'YOUR_ROBLOX_USERNAME' below with your real Roblox username
-- before running this, so you have admin access to the staff panel from the start.
-- You can add more people later from inside the staff panel itself.
insert into staff_whitelist (match_type, match_value, permission_level)
values ('username', 'YOUR_ROBLOX_USERNAME', 'admin')
on conflict do nothing;
