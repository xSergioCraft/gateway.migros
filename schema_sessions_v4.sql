-- Run this in Supabase SQL Editor. Safe to re-run.
--
-- New permission: "sessions.edit_all" (edit ANY session, regardless of host).
-- Hosts and co-hosts can always edit their OWN sessions without it.
--
-- To keep things working exactly as before for people who could already
-- manage sessions, this grants the new permission to every whitelist entry
-- that already has "sessions.manage". If you'd rather hand it out manually
-- in the Whitelist tab, skip this script.
update staff_whitelist
set permissions = permissions || '["sessions.edit_all"]'::jsonb
where permissions ? 'sessions.manage'
  and not (permissions ? 'sessions.edit_all');
