import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";
import { DEFAULT_CONFIG, normalizeConfig } from "@/lib/loadingScreen";

export const LOADING_SCREEN_TAG = "loading-screen";

async function readConfig() {
  const { data, error } = await supabase
    .from("loading_screen_settings")
    .select("config")
    .eq("id", true)
    .maybeSingle();
  if (error) throw error;
  return normalizeConfig(data?.config);
}

// Read by the root layout on every request, so it is cached for a minute and
// flushed immediately when staff save (revalidateTag in the staff route).
const cached = unstable_cache(readConfig, ["loading-screen-config"], {
  revalidate: 60,
  tags: [LOADING_SCREEN_TAG],
});

// Never throws: if the table doesn't exist yet (SQL not run) or Supabase is
// unreachable, the site simply shows the Migros defaults instead of breaking.
export async function getLoadingScreenConfig() {
  try {
    return await cached();
  } catch {
    return normalizeConfig(DEFAULT_CONFIG);
  }
}

// Fresh, uncached read for the staff editor.
export async function getLoadingScreenConfigFresh() {
  try {
    return await readConfig();
  } catch {
    return normalizeConfig(DEFAULT_CONFIG);
  }
}
