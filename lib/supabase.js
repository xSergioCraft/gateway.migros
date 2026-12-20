import { createClient } from "@supabase/supabase-js";

// This client is only ever imported by server-side route handlers (app/api/**).
// SUPABASE_SERVICE_ROLE_KEY must never be exposed with a NEXT_PUBLIC_ prefix
// or shipped to the browser.

// Next.js 14 caches fetch() responses by default. supabase-js uses fetch, so
// without this, whitelist/user reads can come back stale (even across deploys).
const noStoreFetch = (input, init = {}) =>
  fetch(input, { ...init, cache: "no-store" });

export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: { persistSession: false },
    global: { fetch: noStoreFetch },
  }
);
