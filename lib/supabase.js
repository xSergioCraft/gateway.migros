import { createClient } from "@supabase/supabase-js";

// This client is only ever imported by server-side route handlers (app/api/**).
// SUPABASE_SERVICE_ROLE_KEY must never be exposed with a NEXT_PUBLIC_ prefix
// or shipped to the browser.
console.log("[SUPABASE CHECK]", {
  url: process.env.SUPABASE_URL?.split(".")[0]
});

export const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);
