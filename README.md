# Migros Corporation — Careers Gateway

Next.js app: careers listing, multi-section application form, and a real login
system tied to Roblox identity (username, ID, avatar, group role) with
application status tracking.

## How the login works

1. **Create account** — the person types their Roblox username. The server looks
   it up via Roblox's public API and generates a one-time code like `MIGROS-7F3K2Q`.
2. They paste that code anywhere in their Roblox profile bio ("About" section) and save it.
3. They choose a password and submit. The server re-fetches their Roblox bio and
   checks the code is really there — this proves they own the account, without
   needing Roblox OAuth. If it matches, the password is hashed (bcrypt) and the
   account is created.
4. **Log in** — username + password, checked against the stored hash. A signed
   session cookie (JWT, httpOnly) keeps them logged in for 30 days.
5. Once logged in, the profile icon shows their live Roblox avatar, username, ID,
   and current group role (fetched fresh from Roblox each time), plus the status
   of any applications they've submitted (pending / accepted / rejected).

Passwords are never stored in plain text, and the Supabase service role key is
only ever used inside server-side API routes — never sent to the browser.

## 1. Set up Supabase (free)

1. Go to [supabase.com](https://supabase.com) → New project (free tier).
2. Once it's created, open **SQL Editor** → paste the contents of `schema.sql`
   from this project → **Run**.
3. Go to **Project Settings → API** and copy:
   - `Project URL` → this is `SUPABASE_URL`
   - `service_role` secret key → this is `SUPABASE_SERVICE_ROLE_KEY`
     (⚠️ not the `anon` key — the service role key, and never expose it publicly)

## 2. Get your Roblox group ID

Open your group's page on Roblox, the URL looks like
`https://www.roblox.com/groups/XXXXXXXX/your-group-name` — the number is your
`ROBLOX_GROUP_ID`.

## 3. Environment variables

Copy `.env.example` to `.env.local` for local testing, and set the same four
variables in **Vercel → Project Settings → Environment Variables**:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `JWT_SECRET` — any long random string (e.g. `openssl rand -hex 32`)
- `ROBLOX_GROUP_ID`

## 4. Deploy to Vercel

Push this project to a GitHub repo, then in Vercel:

- **Application Preset**: choose **Next.js** (Vercel should auto-detect it once
  `package.json` and the `app/` folder are in the repo — this is different from
  the "Other" preset you used for the plain HTML version).
- **Root Directory**: `./` if this project is at the repo root.
- Add the environment variables above.
- **Deploy**.

## 5. Local development (optional)

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## 6. Staff panel (roles, postings, whitelist, logs)

There's a full staff dashboard built in, gated by a whitelist — no code changes
needed to manage it day-to-day.

### 6.1 Run the second migration

In Supabase → **SQL Editor** → new query → paste the contents of
`schema_staff.sql` → **before running it**, edit the last line to put your own
real Roblox username in place of `YOUR_ROBLOX_USERNAME`, then **Run**.

This creates the `job_postings`, `staff_whitelist`, and `audit_log` tables, moves
the "Public Affairs" posting that used to be hardcoded into the database, and
gives you `admin` access from the start so you're never locked out.

### 6.2 How access works

Access is checked two ways, combined:

- **By Roblox group role** — e.g. add an entry for the role `Corporate` and
  everyone currently holding that rank in your group gets access. Role is
  checked live against Roblox each time, so promotions/demotions apply instantly.
- **By specific username** — an exception list, useful for people who need
  access without necessarily holding a qualifying rank.

If someone matches more than one entry, they get the **highest** level they
qualify for.

### 6.2 How access works

Access is checked two ways, combined:

- **By Roblox group role** — e.g. add an entry for the role `Corporate` and
  everyone currently holding that rank in your group gets access. Role is
  checked live against Roblox each time, so promotions/demotions apply instantly.
- **By specific username** — an exception list, useful for people who need
  access without necessarily holding a qualifying rank.

If someone matches more than one entry, their permissions from **all**
matching entries stack together (a role-based grant and a personal exception
add up rather than overriding each other).

### 6.3 Permissions (run `schema_permissions.sql` for this)

The old fixed Reviewer/Manager/Admin tiers were replaced with **individual,
mix-and-match permissions** — run `schema_permissions.sql` in Supabase's SQL
Editor to switch to this (it safely migrates any existing Reviewer/Manager/
Admin entries you already had to an equivalent set of granular permissions,
so nobody loses access).

| Group | Permission | Grants |
|---|---|---|
| Applications | View | See the Applications tab, read answers |
| | Accept / reject | Change an application's status |
| | Delete | Remove an application permanently |
| LOA | View | See the LOA tab |
| | Accept / reject | Decide a leave request |
| | Delete | Remove a request permanently |
| | Submit LOA requests | Lets this person actually see and use the "Request an LOA" form on the public LOA page — without this, the form is hidden and the API refuses the submission even if someone tries directly |
| Forms | Manage | Create, edit, open, close, and schedule application forms |
| Sessions | Access the Sessions section | See the tab, create/cancel/delete sessions |
| | Host: Shift / Promotional Shift / Event / Training | Lets this person actually create (host) that specific type of session — **on top of** "Access the Sessions section" above, not instead of it |
| | Host: All session types | Shortcut that covers every type at once |
| Maintenance | Manage | See and control the Maintenance tab |
| Whitelist | Manage | Add/remove whitelist entries and their permissions — this is what makes someone able to manage everyone else's access |
| Logs | View | See the activity log |

Adding a new permission later (for a future feature) is one entry in the
`PERMISSIONS` list in `lib/permissions.js` — it shows up in the Whitelist
tab's checkboxes immediately, no migration needed unless a route needs to
start checking it.

### 6.4 Using it

Once your account is on the whitelist, log in on the site — a **"Staff panel"**
button appears next to your profile icon. Only tabs you have at least one
relevant permission for are shown:

- **Applications** — see every submitted application across all forms, expand
  to read answers, and change its status (if you have Accept/reject).
- **LOA** — same idea, for leave-of-absence requests.
- **Forms** — create a new form, or open / close / schedule (pick a date &
  time) an existing one. Needs Forms → Manage.
- **Sessions** — create/cancel sessions. The "Type" dropdown when creating one
  only shows the types you're actually allowed to host.
- **Whitelist** — add or remove who has access, and exactly which checkboxes
  they get. Needs Whitelist → Manage.
- **Maintenance** — needs Maintenance → Manage.
- **Logs** — a combined activity feed of every change across all of the
  above, with who did it and when.

## 7. Schedule Board (Trainings, Shifts, Events, Promotional Shifts) — synced with Discord & Roblox

### 7.1 Run the third migration

Same drill as before: Supabase → **SQL Editor** → paste `schema_sessions.sql` → **Run**.
This creates `sessions` and `session_rsvps`.

### 7.2 Set the shared secret

In **Vercel → Environment Variables**, add:

- `EXTERNAL_API_KEY` — any long random string (e.g. `openssl rand -hex 32`).

This key is what Discord and Roblox will send to prove they're allowed to read
the schedule — nobody else can hit `/api/external/sessions` without it.

### 7.3 On the website

- Everyone gets a **"Schedule"** button in the top bar → shows all upcoming/live
  sessions, who's hosting, and an **RSVP** button (with a live spots counter if
  the session has a capacity limit).
- Staff with **Postings manager** level or higher get a **"Sesiones"** tab in
  the Staff panel to create, cancel, and see who RSVP'd to each one.

### 7.4 On Discord (BotGhost)

BotGhost can poll the same data and keep one message updated, like the "Shifts
Board" bot you showed me. Rough setup inside BotGhost's command/event builder:

1. Create a **Custom Event** (or a scheduled/recurring trigger, depending on
   your BotGhost plan) that runs every so often (e.g. every 5 minutes).
2. Add a **"Send an API Request"** action:
   - Method: `GET`
   - URL: `https://YOUR-SITE.vercel.app/api/external/sessions?key=YOUR_EXTERNAL_API_KEY`
   - This gives you a variable (usually named after the action) containing the
     JSON response — it has a `sessions` array, each with `title`, `host`,
     `coHosts`, `startsAt`, `durationMinutes`, `capacityText`, `status`.
3. Add a **"Send or Edit a Message"** action, set to *edit* the same message
   each time (pick "edit an existing message" and reference the first run's
   message ID) — build the embed text using those variables, looping if
   BotGhost's builder supports it, or just showing the first few sessions.

I can't configure BotGhost directly (it's a separate platform), but if you get
stuck on a specific block, paste a screenshot of that screen and I'll walk you
through it.

### 7.5 In Roblox

1. `roblox_schedule_board.lua` (in this project) has the full script + setup
   steps in its comments — copy it into a `Script` in `ServerScriptService`.
2. In **Game Settings → Security**, turn on **"Allow HTTP Requests"**.
3. Replace the placeholder URL and key at the top of the script with your real
   values.
4. It builds a simple scrolling list by default. If you're using a purchased
   "Physical Boards" asset instead, see the note at the bottom of that script
   — tell me which asset it is and I can adapt it to that asset's own API.

## Notes / things you may want to add later

- There's no "forgot password" flow yet.
- There's no rate limiting on login/register — fine for a small community, but
  worth adding (e.g. via Vercel's built-in Firewall rules) if it grows.
- Only one application per person per job slug is stored (re-submitting updates
  the same row and resets it to "pending").


## 8. Importing questions from a Google Form

When creating a posting (Staff panel → Puestos → New posting), there's an
**"Import from Google Form"** button above the questions field.

**How it works:** the form must be shared as *"Anyone with the link can view/
respond"*. Paste its URL and hit Import — the server fetches the form's public
page and reads an embedded data structure Google's own form-renderer uses,
pulls out the questions, and groups them into the same number of pages as the
original form (Google's page breaks map 1:1 to the paging you already have in
the application flow). You get a review screen to uncheck anything you don't
want before it fills in the questions field.

**Important limits, so there are no surprises:**
- This is **not an official Google API** — there's no supported way to just
  read an arbitrary form's structure from a URL, so this works by parsing an
  internal, undocumented data blob from the page. It's a widely-used technique
  and has been stable for years, but Google could change it without notice.
  If imports suddenly stop working, that's almost certainly why — tell me and
  I'll adjust the parser.
- Processing takes a few seconds, not literally minutes — the progress bar
  shows real steps (connect → read questions → group into pages → scan for
  images) rather than an artificial wait.
- Only **question text and page breaks** come across. Answer types (short
  text vs. multiple choice, etc.), required/optional settings, and validation
  rules are not imported — every imported question becomes a long-answer text
  box, matching how the rest of this application form works.
- If the form has images, they're detected and listed, but **nothing is done
  with them yet** — this needs a decision on what "keeping" an image should
  actually do on the posting (e.g. a banner image? attached to a specific
  question?) before it's worth building.

## 9. Page images on applications

Run the migration first: Supabase → SQL Editor → paste `schema_page_images.sql` → Run.

When creating a posting, there's a **"Page images"** section where you can paste
an image URL for the intro page, each question page, and the final confirmation
page. Applicants see that image while filling out that specific page.

If you import from a Google Form, any images found in it show up with a
dropdown so you can assign each one directly to a page (or skip it) instead of
typing URLs by hand.

**Current limitation:** page images can only be set when a posting is first
created — there's no edit screen yet for changing them (or any other field) on
a posting that already exists. For now, that has to be done directly in
Supabase's Table Editor (`job_postings` → `page_images` column, a JSON object
like `{"0": "https://...", "1": "https://...", "final": "https://..."}`). Say
the word if you want a proper "Edit posting" screen added to the Staff panel.

## 10. Maintenance mode

Run the migration first: Supabase → SQL Editor → paste
`schema_maintenance_and_notify.sql` → Run. This also sets up everything
needed for section 11 (Discord DM notifications) below, in the same file.

In the Staff panel, **Admin-only** members get a **"Maintenance"** tab with:

- A checkbox to turn maintenance **ON right now**.
- Optional **schedule start / auto-off** date-times.
- A custom **message** shown to visitors.

Whenever maintenance is active (turned on manually, or because a scheduled
start time has passed and no end time has passed yet), every visitor sees a
full-screen overlay — dark background, orange glow accents, the Migros
Corporation mark, your message, and a big countdown if you set an auto-off
time. **Staff members are never blocked by it**, so an admin can always get
back in to turn it off, even if it's already showing to everyone else.

## 11. Discord DM notifications for sessions

"RSVP" is now called **"Notify Me"** throughout the schedule board. When
someone clicks it, and they've linked a Discord User ID (see below), they get
DMed automatically:

- **Right when they sign up** ("You're signed up for X").
- **When the session starts** and **when it ends** (detected automatically —
  no staff action needed).
- **If staff cancels it**, or **reschedules it to a later time**.

None of this spams — each of those only fires once per actual change.

### 11.1 How someone links their Discord ID

There's no OAuth for this (that's a much bigger project) — it's self-reported.
In the **profile panel** (click your avatar while logged in), there's a
"Discord notifications" field. To find their own ID: in Discord, **Settings →
Advanced → enable Developer Mode**, then right-click their own profile picture
→ **Copy User ID**, and paste it in.

*Trade-off to be aware of:* since this isn't verified, someone could type in
someone else's Discord ID and that other person would get their DMs instead.
Low-stakes for a schedule reminder bot, but worth knowing. A verified version
of this (similar to the Roblox bio-code check) is possible later if it becomes
an issue.

### 11.2 Setting up the BotGhost side

This needs a **second** recurring event in BotGhost (separate from the
schedule board one from section 7), polling a different endpoint:

1. New Custom Event, recurring — poll **every 1-2 minutes** (this one should
   run more often than the schedule board, so DMs go out promptly).
2. **Send an API Request**:
   - `GET https://YOUR-SITE.vercel.app/api/external/notifications?key=YOUR_EXTERNAL_API_KEY`
   - Name it e.g. `notifycheck`.
3. For **each** of the 3 slots the response contains (`notification1`,
   `notification2`, `notification3`), add a condition block: *if*
   `{notifycheck.response.notification1.discordUserId}` is **not empty**,
   then add a **"Send a Direct Message"** action targeting
   `{notifycheck.response.notification1.discordUserId}` with content
   `{notifycheck.response.notification1.message}`. Repeat for slots 2 and 3.

**Why only 3 at a time:** BotGhost's builder doesn't have a reliable way to
loop over a list of unknown length (we ran into this same limitation with the
schedule board back in section 7). Flattening to a handful of numbered slots
is the workaround. Polling every 1-2 minutes keeps the queue from backing up
under normal load — if your community is very large and this isn't fast
enough, raising `BATCH_SIZE` in `app/api/external/notifications/route.js`
(currently 3) and testing whether BotGhost can chain more slots is the next
lever to pull.

## 12. LOA (Leave of Absence) requests

### 12.1 Run the migration

Supabase → SQL Editor → paste `schema_loa.sql` → Run. This also extends the
existing notification queue so a message can target a **Discord channel**
instead of (or as well as) a specific person — needed for posting full LOA
details to a staff channel.

### 12.2 Set the channel

In Vercel → Environment Variables, add:

- `LOA_DISCORD_CHANNEL_ID` — the Discord channel ID where new LOA requests
  should be posted in full.

### 12.3 How it works

- Everyone gets an **"LOA"** button in the top bar → shows your policy/
  requirements (edit these freely in `lib/loaPolicy.js`), and a form: start
  date, end date, reason. Your current rank is pulled automatically from
  Roblox.
- The moment someone submits, the full request (username, rank, dates,
  reason) is queued to post in `LOA_DISCORD_CHANNEL_ID` — same delivery
  mechanism as the session/application notifications.
- Staff (**Reviewer** and above) get an **"LOA"** tab in the Staff panel to
  accept, reject (both with an optional note, sent to the requester as a DM
  the same way application decisions work — edit the wording in
  `lib/messageTemplates.js`), or mark pending again. **Manager** and above can
  delete a request outright.
- The requester's own status (pending/accepted/rejected) is visible in their
  profile panel too, same as applications.

### 12.4 About deciding from inside Discord

You mentioned wanting to accept/reject/delete a request **from Discord
directly** (buttons on the posted message), not just from the Staff panel.
That part isn't built yet — it needs actual bot-side code (handling button
clicks, then calling back into this site) rather than something BotGhost's
no-code builder can do reliably, and depends on which bot setup you're
running (the standalone `migros-bot` project, or something else). If you want
this, share whichever bot project you're currently using and I'll wire it up
— the site is already ready for it (all it needs is a small protected
endpoint for the bot to call when a button is clicked, mirroring the existing
`EXTERNAL_API_KEY` pattern). For now, use the Staff panel's LOA tab, which
already has full accept/reject/delete.

### 12.5 BotGhost note

If you're still using BotGhost for the notification polling from section 11,
the flattened `notification1/2/3` shape now also includes a `channelId`
field. For each slot, branch on which one is filled in:

- `discordUserId` not empty → **Send a Direct Message** (as before).
- `channelId` not empty → **Send a Message** to that channel ID instead.

## 13. Per-form access and the application blacklist

### 13.1 Run the migration

Supabase → SQL Editor → paste `schema_blacklist.sql` → Run. No changes needed
to any existing table for this - it's a new table on its own.

### 13.2 Scoping Forms access to specific forms

In **Whitelist**, the "Forms" permission group now has two ways to grant access:

- **"All forms"** (the original checkbox) — create new forms, and manage every existing one.
- **Specific form(s)** — a list of checkboxes (one per form that currently exists) right below it. Checking one only grants access to that single form: edit it, open/close/schedule it — but this person can't create brand-new forms, and the Forms tab only shows them the form(s) they were granted.

Both can be combined (e.g. "All forms" gives everything anyway, so the specific
checkboxes are mostly useful for people who should *only* touch one or two
particular forms and nothing else).

### 13.3 Blacklisting someone from applying

New **"Blacklist"** tab in the Staff panel (needs the "Manage the application
blacklist" permission). Add an entry the same way as the whitelist — by role
or by username — and choose:

- **All forms** — blocked from applying anywhere on the site.
- **Specific form(s)** — blocked only from the form(s) you check.

Enforcement happens both in the UI (the form shows "You're not eligible to
apply to this position right now" instead of the application, so nobody
wastes time filling it out) and on the server (the submit endpoint refuses it
even if someone tries to bypass the UI).

## 14. LOA policy enforcement (fixed)

The written requirements on the LOA page (Monday-start/Sunday-end, 30-day max,
cooldown) weren't actually being checked before - they were just text. Now
the server enforces:

- **Start day / end day** — start must be a Monday, end must be a Sunday.
- **Max duration** — `LOA_MAX_DURATION_DAYS` in `lib/loaPolicy.js` (default 30).
- **Cooldown** — `LOA_COOLDOWN_DAYS` in `lib/loaPolicy.js` (default 14), counted
  from the end date of their most recent non-rejected request. Also blocks a
  new submission outright while a previous one is still pending.

Change the two numbers in `lib/loaPolicy.js` to match your real policy - no
other code needs to change.

## 15. Reset a lost account (Accounts tab)

New permission: **"Reset a user's account verification"** (Accounts group in
Whitelist). Whoever has it gets an **"Accounts"** tab in the Staff panel:
search by username, click **Reset verification**.

This clears just their password and verified status - it's the same fix that
used to require running SQL by hand in Supabase (`update users set verified =
false, password_hash = null where ...`). Everything else on the account
(applications, LOA history, session sign-ups, linked Discord ID) stays
exactly as it was. The person then goes through "Create account" again -
same Roblox bio-code step - to set a new password on their existing account.

## 16. Per-form permissions for Applications

Same idea as section 13's per-form access for Forms, now applied to the
Applications group in Whitelist. Below the three "all forms" checkboxes
(View / Accept-reject / Delete), there's a per-form breakdown: for each
existing form, three small checkboxes — **View**, **Decide**, **Delete** —
that grant just that action for just that one form's submitted applications.

Example: check only "View" next to "Public Affairs Applications" for someone,
and they'll see that form's applications in the Applications tab, read the
answers, but have no Accept/Reject/Delete buttons - a "View only" note shows
instead. Everything is enforced server-side too, not just hidden in the UI.

These stack with the "all forms" checkboxes and with each other (someone
could have full access to one form and view-only on another, for instance).

## 17. Sessions: manual status, recurring sessions, and a redesigned board

### 17.1 Run the migration

Supabase → SQL Editor → paste `schema_sessions_v2.sql` → Run.

### 17.2 Manual status override

In the Sessions tab, click any session card to open its detail panel. The
**Status** dropdown lets you force it to Scheduled / In Progress / Completed
regardless of what the clock says - useful if a session runs long, starts
early, or you just want to reflect reality manually. Pick "Automatic" to go
back to the normal time-based behavior. This also feeds the same Discord DM
system from section 11 - forcing a session to "In Progress" sends the
"starting now" DM to everyone signed up, same as if it had started naturally.

Cancelling is still its own separate action (the "Cancel session" button) -
it's not part of the status dropdown, since it also affects RSVPs and
notifications differently than the three time-based states.

### 17.3 Recurring sessions

New **"Recurring"** sub-tab inside Sessions. Create one with a type, title,
host, day of the week, and a time - **entered in UTC**, labelled clearly in
the form to avoid the kind of timezone mixup we hit earlier with Maintenance
mode. It then keeps real sessions auto-generated about 4 weeks into the
future at all times, with no cron job needed - generation happens quietly
whenever anyone loads the schedule (public board or staff panel), and it's
safe to run repeatedly (never creates duplicates for the same week).

Pausing a recurrence stops new occurrences from being made; sessions already
generated stay as they are. Deleting works the same way - it doesn't retroactively
touch anything already on the calendar.

### 17.4 Redesigned Sessions board (Staff panel)

The old plain table is now a proper board, inspired by the layout you shared:

- A **week strip** to jump between days, with Today/←/→ controls.
- A **legend** with a colored dot per session type, plus a **"Show my
  sessions only"** filter (matches you as host or co-host).
- **Columns per type** (only the types that have something on the selected
  day), each a stack of cards sorted by time.
- Clicking a card opens the **detail panel** below: host/co-host chips,
  the status control, cancel/reinstate, delete, and who's signed up.

One adaptation from your screenshot on purpose: everything uses this site's
existing light navy/amber theme rather than a dark theme, to stay visually
consistent with the rest of the gateway (careers page, LOA, etc.) instead of
having one section look like a different app.

### 17.5 Nicer host/co-host display everywhere

Both the public Schedule Board and the new staff board now show the host and
each co-host as small colored chips with an initials avatar bubble (a
different color per person, generated from their username) instead of a
plain "Hosted by @x & @y" sentence.

## 18. Session descriptions, Delayed status, and per-type colors

### 18.1 Run the migration

Supabase → SQL Editor → paste `schema_sessions_v3.sql` → Run.

### 18.2 Descriptions

Sessions now have an optional description. Set it when creating one (New
session form), or edit it any time from the session's detail panel in the
Sessions tab ("Save description"). It appears on the public Schedule board
and on the in-game Roblox board.

### 18.3 Delayed status

"Delayed" was added alongside Scheduled / In Progress / Completed in the
status dropdown. Marking a session delayed DMs everyone signed up
("has been delayed, we'll update you once we have a new time"), the same way
cancelling and rescheduling already did.

### 18.4 Per-type colors, everywhere

Each session type now has one color used consistently across the whole system:

| Type | Color |
|---|---|
| Training | pink `#D9539B` |
| Shift | red `#C4483C` |
| Event | green `#2F8F6C` |
| Promotional Shift | amber `#B9822A` |

They're defined in two places that must be kept in sync by hand:
`TYPE_COLOR` in `app/page.js` (web) and `TYPE_COLOR` in
`roblox_schedule_board.lua` (in-game). If you change one, change the other.

### 18.5 Roblox board rewrite

`roblox_schedule_board.lua` was rebuilt:

- **UICorner everywhere** — rounded cards, pill-shaped status badges, circular avatars.
- **Real avatars** for the host and every co-host, fetched with
  `Players:GetUserThumbnailAsync` and cached in-memory so refreshes don't refetch.
  The website's `/api/external/sessions` endpoint now resolves each username to a
  Roblox ID for this (one batched lookup per refresh, not one per person).
  If a username can't be resolved, it falls back to a colored initial bubble
  rather than breaking the card.
- **Type-colored accent bar** on each card, plus the type name above the title.
- **Descriptions** rendered under the title.
- **Delayed** status supported with its own color.
- The board only clears itself *after* a successful fetch now, so a brief
  network failure leaves the last good board up instead of blanking it.


## 19. Full session editing (host / co-host / "Edit all sessions")

### 19.1 Run the migration

Supabase → SQL Editor → paste `schema_sessions_v4.sql` → Run. This grants the new
permission to everyone who already had "Access the Sessions section", so nothing
changes for them until you decide otherwise.

### 19.2 Who can edit a session

An existing session can be edited, cancelled, reinstated, status-overridden or
deleted by:

- its **host**,
- any of its **co-hosts** (matched by Roblox username), or
- anyone with the new **"Edit ALL sessions"** permission (`sessions.edit_all`, Sessions group in the Whitelist tab).

Everyone else with the Sessions tab sees the session as **view only**. This is enforced
on the server, not just hidden in the UI.

### 19.3 What can be edited

In the Sessions tab, click a session, then **Edit session**: type, title, description,
host, co-hosts, date & time, duration and capacity. Changing the date/time DMs everyone
who signed up. Changing the type requires permission to host the new type
(or "Edit ALL sessions").

Known limitation: if you move a session that was auto-generated by a recurring
template, the recurring generator may create a fresh session at the original slot again.
Pause or edit the recurring template if you don't want that.

## User settings (avatar → Settings)

Per-user preferences live in `users.settings` (jsonb). Run `schema_user_settings.sql` once in Supabase.

- **Appearance**: Classic / White / Black theme, compact density, reduced motion
- **Schedule**: 12h/24h, time zone, hide finished sessions
- **Notifications**: per-type Discord DM toggles (session start/end/changes, sign-up confirmations, application and LOA decisions)
- **Gateway**: start page after signing in (Home, Careers or Schedule), reset to defaults

Defaults, validation and the list of keys: `lib/userSettings.js`. API: `GET/PATCH /api/account/settings`.

## Home page and routes

| Route | What it is |
|---|---|
| `/` | Home page (orange look): hero, quick links, Migros Rush mini-game, departments |
| `/careers` | Careers listing and the multi-section application form (this used to be `/`) |
| `/schedule` | Schedule board |
| `/loa`, `/staff` | LOA and Staff panel (permission-gated) |

- Home content: `app/page.js`. Its styles are all prefixed `mh-` and live in `app/home.css`; the line icons and logo mark are in `components/HomeParts.js`.
- The home page has its own header and footer (`HomeTopbar` in `components/SiteShell.js`). It shares the same sign-in / account panel as the rest of the site. Every other page keeps the gateway top bar.
- The home page always uses the orange look and ignores the White / Black theme setting.
- To change the departments shown on the home page, edit the `DEPARTMENTS` list at the top of `app/page.js`.
- Migros Rush keeps best scores in the browser (`localStorage`, key `migros_rush_runs`). Nothing is stored in Supabase.
- Links that used to point to `/` for careers now point to `/careers`, and the "Back" links on other pages say "Back to home".

## 18. Loading screen (Staff panel > Loading screen)

A Discord-style loading screen: animated Migros logo, rotating "What's new" / tip notes, progress bar, an owners strip, and a transition into the site when it finishes. Everything has Migros defaults and is editable by staff.

**Setup (once):** run `schema_loading_screen.sql` in the Supabase SQL Editor. It creates the settings table and the public `loading-screen` storage bucket used for uploaded images / videos. Until you run it the site simply shows the Migros defaults (nothing breaks), but saving from the panel needs the table.

**Permissions (Whitelist > new "Loading Screen" section):**
- `loadingscreen.manage` — full control: timing, transition, logo, colors, background (color / image / video), notes, tips, owners.
- `loadingscreen.notes` — content only: update notes, tips, owners and status text. Cannot change the look.

**What staff can change:** brand name and tagline, custom logo and its animation, 6 theme colors (+ presets), background (animated default, solid color, image or video with darken/blur), notes and tips (type, custom label, title, text, small image, order), rotation speed and shuffle, owners with avatars, status lines, how often it shows (once per session / daily / always), minimum and maximum time, Skip button, and the exit transition (Iris, Doors, Fly to header, Fade). A live preview (desktop / phone / full screen) updates as you edit. Uploads go straight to Supabase Storage (images up to 8 MB, videos up to 50 MB); you can also paste a link.

**Notes**
- Add `?loadingscreen=1` to any page address to force the loading screen for testing.
- Saved changes reach visitors within about a minute (the setting is cached for 60 s, and flushed when you press Save).
- The root layout is now rendered per request (`dynamic = "force-dynamic"`) so the loading screen can use the saved theme from the very first paint, without a flash.
- Visitors with "reduce motion" (system or account setting) get a plain fade instead of the animated transition. Without JavaScript the loading screen is not shown.

## 7. Profiles, badges and profile moderation

Every account now has a Discord-style profile (banner, picture, display name,
pronouns, bio, online status, custom status, links, accent color, badges and
group role) at `/profile/<username>`.

### 7.1 Run the migration

Supabase → **SQL Editor** → paste `schema_profiles.sql` → **Run**. It adds the
profile columns to `users`, the `badges` / `user_badges` tables (with a few
starter badges) and a public `profile-media` storage bucket. Safe to re-run.

### 7.2 What users can do

Account panel → **Edit profile** (or **Settings → Profile**): live preview, upload
a profile picture and banner (PNG/JPG/WEBP/GIF, 4 MB / 8 MB), pick colors,
pronouns, status (online / away / do not disturb / invisible), a custom status,
up to 3 links, hide individual badges, and choose who can see the profile
(everyone / signed-in members / only me). "Online" is real: the site sends a
heartbeat every 2 minutes and shows people offline after ~6 minutes of silence.
Session hosts on the schedule link to their profile.

### 7.3 Badges

Badges show as an icon, a text tag, or both (set per badge). Create them in
**Staff panel → Accounts → Badge catalog** (emoji or uploaded image, color,
order). Award them from **Accounts → Manage → Badges**, or from SQL (examples at
the bottom of `schema_profiles.sql`). Awarding sends the user a Discord DM if they
linked their ID (toggle: Settings → Notifications → "Badges & profile moderation").

### 7.4 Moderation

**Accounts → Manage → Moderation**: clear parts of a profile (name, pronouns,
bio, picture, banner, status, links), lock fields for 24 h / 7 d / 30 d / until
lifted (or everything), and hide a profile. A reason is required, shown to the
user and written to the Logs; the History tab lists everything done to that account.

### 7.5 New whitelist permissions

| Permission | Allows |
| --- | --- |
| `accounts.view` | Open the Accounts tab and see profiles (read-only) |
| `profiles.moderate` | Clear profile content |
| `profiles.restrict` | Lock / unlock profile editing |
| `profiles.hide` | Hide / unhide a profile |
| `profiles.view_hidden` | See hidden and private profiles |
| `badges.manage` | Create, edit, delete badges |
| `badges.award` | Award / revoke any badge |
| `badges.award:<slug>` | Award / revoke only that badge (pick them in the Whitelist tab) |

Existing entries keep working: `accounts.reset_verification` still opens the
Accounts tab, as before.

### 7.6 If something says "Not authorized" or the profile buttons do nothing

1. Run `schema_profiles.sql` again in Supabase (it is safe to repeat). It also adds
   `users.group_role` / `group_role_at`, where the last Roblox group role is kept.
2. While logged in, open **`/api/account/diagnostics`** in the browser. It lists,
   with yes/no answers and no secrets, whether the environment variables, the
   database columns/tables, the storage bucket, the session and the Roblox group
   lookup are OK, and which role the staff check used (live, stored, or none).

How it works: Roblox rate-limits server IPs, so the group-role lookup can fail.
A role stored less than 5 minutes ago is used without asking Roblox; if Roblox
doesn't answer, the stored role is used however old it is. If there is neither,
the site says "temporary, reload" instead of hiding staff access, and keeps
whatever it already knew. `/api/auth/me` retries three times and a failure in
the profile part can no longer stop an account from loading.

The `npm warn Unknown env config "cache-dir"` line in the Vercel build log comes from
the build machine itself, not from this project, and doesn't affect the build.
