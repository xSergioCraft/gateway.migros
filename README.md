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

## Notes / things you may want to add later

- There's no "forgot password" flow yet.
- There's no rate limiting on login/register — fine for a small community, but
  worth adding (e.g. via Vercel's built-in Firewall rules) if it grows.
- Only one application per person per job slug is stored (re-submitting updates
  the same row and resets it to "pending").
- To mark an application as accepted/rejected, for now that's a manual update
  in Supabase's Table Editor (`applications` table → `status` column). If you
  want a staff-facing review dashboard to do this from the UI instead of the
  Supabase dashboard, that's a reasonable next feature.
