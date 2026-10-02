import { normalizeSettings } from "@/lib/userSettings";

// `kind` is optional. When given (e.g. "sessionStart"), the message is skipped if the
// user turned that notification off in their settings. Keys: see DEFAULT_SETTINGS.notify.
export async function enqueueNotification(supabase, discordUserId, message, kind) {
  if (!discordUserId) return; // silently skip users who haven't linked a Discord ID
  if (kind) {
    const { data } = await supabase
      .from("users")
      .select("settings")
      .eq("discord_user_id", discordUserId)
      .limit(1)
      .maybeSingle();
    if (data && normalizeSettings(data.settings).notify[kind] === false) return;
  }
  await supabase.from("notification_queue").insert({ discord_user_id: discordUserId, message });
}

export async function enqueueChannelNotification(supabase, channelId, message) {
  if (!channelId) return; // silently skip if no channel is configured
  await supabase.from("notification_queue").insert({ channel_id: channelId, message });
}

export async function enqueueForSessionSubscribers(supabase, sessionId, message, kind) {
  const { data: rsvps } = await supabase
    .from("session_rsvps")
    .select("users(discord_user_id, settings)")
    .eq("session_id", sessionId);

  for (const r of rsvps || []) {
    const discordId = r.users?.discord_user_id;
    if (!discordId) continue;
    if (kind && normalizeSettings(r.users?.settings).notify[kind] === false) continue;
    await supabase.from("notification_queue").insert({ discord_user_id: discordId, message });
  }
}
