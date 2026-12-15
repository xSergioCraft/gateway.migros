// Flat catalog of every granular permission in the system. Add a new one
// here and it immediately becomes selectable in the Whitelist tab.
export const PERMISSIONS = [
  { key: "applications.view", label: "View applications (all forms)", group: "Applications" },
  { key: "applications.decide", label: "Accept / reject applications (all forms)", group: "Applications" },
  { key: "applications.delete", label: "Delete applications (all forms)", group: "Applications" },

  { key: "loa.request", label: "Allowed to submit an LOA request", group: "LOA" },
  { key: "loa.view", label: "View LOA requests", group: "LOA" },
  { key: "loa.decide", label: "Accept / reject LOA requests", group: "LOA" },
  { key: "loa.delete", label: "Delete LOA requests", group: "LOA" },

  { key: "forms.manage", label: "All forms (create new ones + manage every existing one)", group: "Forms" },

  { key: "blacklist.manage", label: "Manage the application blacklist", group: "Blacklist" },

  { key: "sessions.manage", label: "Access the Sessions section (create/cancel sessions)", group: "Sessions" },
  { key: "sessions.host.shift", label: "Host: Shift", group: "Sessions" },
  { key: "sessions.host.promotional_shift", label: "Host: Promotional Shift", group: "Sessions" },
  { key: "sessions.host.event", label: "Host: Event", group: "Sessions" },
  { key: "sessions.host.training", label: "Host: Training", group: "Sessions" },
  { key: "sessions.host.all", label: "Host: All session types", group: "Sessions" },
  { key: "sessions.edit_all", label: "Edit ALL sessions (any host, any type - not just ones you host or co-host)", group: "Sessions" },

  { key: "loadingscreen.manage", label: "Full control: theme, background, logo, timing, notes, tips and owners", group: "Loading Screen" },
  { key: "loadingscreen.notes", label: "Content only: update notes, tips and owners (no theme / background changes)", group: "Loading Screen" },

  { key: "maintenance.manage", label: "Manage maintenance mode", group: "Maintenance" },
  { key: "whitelist.manage", label: "Manage the staff whitelist", group: "Whitelist" },
  { key: "logs.view", label: "View activity logs", group: "Logs" },
  { key: "accounts.view", label: "Open the Accounts tab: list accounts and see their profiles (read-only)", group: "Accounts" },
  { key: "accounts.reset_verification", label: "Reset a user's account verification (helps people who lost their password)", group: "Accounts" },

  { key: "profiles.moderate", label: "Clear profile content: bio, banner, picture, name, pronouns, status, links", group: "Profile moderation" },
  { key: "profiles.restrict", label: "Restrict profile editing (lock fields for a while or until lifted)", group: "Profile moderation" },
  { key: "profiles.hide", label: "Hide a profile from everyone else", group: "Profile moderation" },
  { key: "profiles.view_hidden", label: "See hidden and private profiles", group: "Profile moderation" },

  { key: "badges.manage", label: "Create, edit and delete badges (the badge catalog)", group: "Badges" },
  { key: "badges.award", label: "Award / revoke ANY badge", group: "Badges" },
];

const VALID_KEYS = new Set(PERMISSIONS.map((p) => p.key));

// "forms.manage" (the blanket grant) is a fixed catalog entry, but a single
// form's scoped grant is "forms.manage:<slug>" - slugs are created on the
// fly by staff, so these can't be checked against a fixed list.
const SCOPED_FORM_PATTERN = /^forms\.manage:.+/;

// Same idea for applications: "applications.view:<slug>" /
// "applications.decide:<slug>" / "applications.delete:<slug>" grant that one
// action, scoped to a single form's submitted applications only.
const SCOPED_APPLICATION_PATTERN = /^applications\.(view|decide|delete):.+/;

// And for badges: "badges.award:<slug>" lets someone award / revoke just that
// one badge (e.g. a department head who may only hand out "Session Host").
const SCOPED_BADGE_PATTERN = /^badges\.award:.+/;

export function sanitizePermissions(list) {
  return (Array.isArray(list) ? list : []).filter(
    (k) => VALID_KEYS.has(k) || SCOPED_FORM_PATTERN.test(k) || SCOPED_APPLICATION_PATTERN.test(k) || SCOPED_BADGE_PATTERN.test(k)
  );
}

export function hasPermission(perms, key) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  return set.has(key);
}

// "sessions.host.all" is a shortcut that covers every specific session type.
export function canHostSessionType(perms, type) {
  return hasPermission(perms, `sessions.host.${type}`) || hasPermission(perms, "sessions.host.all");
}

// Who may edit / cancel / reinstate / delete an existing session:
//  - anyone with "sessions.edit_all", or
//  - the session's host, or one of its co-hosts (matched by Roblox username).
// Everyone still needs "sessions.manage" to reach the Sessions section at all.
export function canEditSession(perms, username, session) {
  if (!session) return false;
  if (hasPermission(perms, "sessions.edit_all")) return true;
  const me = (username || "").toLowerCase();
  if (!me) return false;
  if ((session.host_username || "").toLowerCase() === me) return true;
  return (session.co_hosts || []).some((c) => (c || "").toLowerCase() === me);
}

// Loading screen: "loadingscreen.manage" edits everything; "loadingscreen.notes"
// only the notes / tips / owners content. Either one opens the tab.
export function canManageLoadingScreen(perms) {
  return hasPermission(perms, "loadingscreen.manage");
}

export function canEditLoadingScreenContent(perms) {
  return hasPermission(perms, "loadingscreen.manage") || hasPermission(perms, "loadingscreen.notes");
}

// Forms scoping: "forms.manage" grants every form. Without it, a
// "forms.manage:<slug>" entry grants just that one form.
export function canCreateForms(perms) {
  return hasPermission(perms, "forms.manage");
}

export function canManageForm(perms, slug) {
  return hasPermission(perms, "forms.manage") || hasPermission(perms, `forms.manage:${slug}`);
}

export function hasAnyFormsPermission(perms) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  for (const key of set) {
    if (key === "forms.manage" || SCOPED_FORM_PATTERN.test(key)) return true;
  }
  return false;
}

export function getScopedFormSlugs(perms) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  return [...set]
    .filter((k) => SCOPED_FORM_PATTERN.test(k))
    .map((k) => k.slice("forms.manage:".length));
}

// Applications scoping: "applications.view/decide/delete" (blanket) covers
// every form's applications. Without the blanket, an
// "applications.<action>:<slug>" entry grants just that action for that one
// form's applications.
export function canViewApplications(perms, slug) {
  return hasPermission(perms, "applications.view") || hasPermission(perms, `applications.view:${slug}`);
}

export function canDecideApplications(perms, slug) {
  return hasPermission(perms, "applications.decide") || hasPermission(perms, `applications.decide:${slug}`);
}

export function canDeleteApplications(perms, slug) {
  return hasPermission(perms, "applications.delete") || hasPermission(perms, `applications.delete:${slug}`);
}

export function hasAnyApplicationsPermission(perms) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  for (const key of set) {
    if (key === "applications.view" || /^applications\.(view|decide|delete):.+/.test(key)) return true;
  }
  return false;
}

export function getScopedApplicationSlugs(perms, action) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  const prefix = `applications.${action}:`;
  return [...set].filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
}

// Accounts / profiles / badges. Any one of these opens the Accounts tab; each
// action inside it then checks its own permission.
export function hasAnyAccountsPermission(perms) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  for (const key of set) {
    if (key.startsWith("accounts.") || key.startsWith("profiles.") || key === "badges.manage" || key === "badges.award" || SCOPED_BADGE_PATTERN.test(key)) return true;
  }
  return false;
}

export function canAwardBadge(perms, slug) {
  return hasPermission(perms, "badges.award") || hasPermission(perms, `badges.award:${slug}`);
}

export function hasAnyBadgeAwardPermission(perms) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  for (const key of set) if (key === "badges.award" || SCOPED_BADGE_PATTERN.test(key)) return true;
  return false;
}

export function getScopedBadgeSlugs(perms) {
  const set = perms instanceof Set ? perms : new Set(perms || []);
  return [...set].filter((k) => SCOPED_BADGE_PATTERN.test(k)).map((k) => k.slice("badges.award:".length));
}

// Checks a user's Roblox username and live group role against the whitelist
// table, and returns the UNION of permissions from every matching entry
// (a role-based entry and a personal exception can stack, they don't override
// each other).
export async function getStaffPermissions(supabase, { robloxUsername, groupRole }) {
  const { data: entries } = await supabase.from("staff_whitelist").select("*");
  const perms = new Set();
  if (!entries) return perms;

  for (const entry of entries) {
    let matches = false;
    if (entry.match_type === "username" && robloxUsername) {
      matches = entry.match_value.toLowerCase() === robloxUsername.toLowerCase();
    } else if (entry.match_type === "role" && groupRole) {
      matches = entry.match_value.toLowerCase() === groupRole.toLowerCase();
    }
    if (matches) {
      for (const p of sanitizePermissions(entry.permissions)) perms.add(p);
    }
  }
  return perms;
}
