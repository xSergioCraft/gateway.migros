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
