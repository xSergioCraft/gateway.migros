export async function logAudit(supabase, { actorUsername, actorRobloxId, action, target, details }) {
  await supabase.from("audit_log").insert({
    actor_username: actorUsername || null,
    actor_roblox_id: actorRobloxId || null,
    action,
    target: target || null,
    details: details || null,
  });
}
