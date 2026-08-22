export async function enqueueNotification(supabase, discordUserId, message) {
  if (!discordUserId) return; // silently skip users who haven't linked a Discord ID
  await supabase.from("notification_queue").insert({ discord_user_id: discordUserId, message });
}

export async function enqueueChannelNotification(supabase, channelId, message) {
  if (!channelId) return; // silently skip if no channel is configured
  await supabase.from("notification_queue").insert({ channel_id: channelId, message });
}

export async function enqueueForSessionSubscribers(supabase, sessionId, message) {
  const { data: rsvps } = await supabase
    .from("session_rsvps")
    .select("users(discord_user_id)")
    .eq("session_id", sessionId);

  for (const r of rsvps || []) {
    const discordId = r.users?.discord_user_id;
    if (discordId) await enqueueNotification(supabase, discordId, message);
  }
}
