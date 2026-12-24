import { createClient } from "@supabase/supabase-js";

// This client is only ever imported by server-side route handlers (app/api/**).
// SUPABASE_SERVICE_ROLE_KEY must never be exposed with a NEXT_PUBLIC_ prefix
// or shipped to the browser.

// Next.js 14 caches fetch() responses by default. supabase-js uses fetch, so
// without this, whitelist/user reads can come back stale (even across deploys).
const noStoreFetch = (input, init = {}) =>
  fetch(input, { ...init, cache: "no-store" });

const supabaseUrl = process.env.SUPABASE_URL || "https://placeholder.supabase.co";
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "placeholder-service-role-key";

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false },
  global: { fetch: noStoreFetch },
});
