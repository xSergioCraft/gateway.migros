-- Run this in Supabase SQL Editor (same project as everything else).

alter table staff_whitelist add column if not exists permissions jsonb not null default '[]';

-- Migrate existing level-based entries to the new granular permission set,
-- so nobody loses access during the switch. Safe to re-run.
update staff_whitelist set permissions = (
  case permission_level
    when 'admin' then '["applications.view","applications.decide","applications.delete","loa.view","loa.decide","loa.delete","forms.manage","sessions.manage","sessions.host.all","whitelist.manage","maintenance.manage","logs.view"]'::jsonb
    when 'manager' then '["applications.view","applications.decide","loa.view","loa.decide","forms.manage","sessions.manage","sessions.host.all","logs.view"]'::jsonb
    when 'reviewer' then '["applications.view","applications.decide","loa.view","loa.decide","logs.view"]'::jsonb
    else '[]'::jsonb
  end
)
where permissions = '[]'::jsonb and permission_level is not null;

-- The old `permission_level` column is left in place, unused, in case you
-- want to double check the migration before removing it. Once you've
-- confirmed the new Whitelist tab works the way you want, you can drop it:
--   alter table staff_whitelist drop column permission_level;
