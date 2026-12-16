"use client";

import { useCallback, useEffect, useState } from "react";
import { canAwardBadge, hasPermission } from "@/lib/permissions";
import { LOCK_DURATIONS, MOD_FIELDS } from "@/lib/profile";
import { BadgeChip, ProfileCard } from "@/components/profile/ProfileCard";

const ACTION_LABEL = {
  badge_awarded: "Badge awarded",
  badge_revoked: "Badge revoked",
  profile_cleared: "Profile content cleared",
  profile_restricted: "Editing restricted",
  profile_unrestricted: "Restriction lifted",
  profile_hidden: "Profile hidden",
  profile_unhidden: "Profile made visible",
  account_verification_reset: "Verification reset",
};

function fieldLabels(ids = []) {
  return ids.map((id) => (id === "all" ? "everything" : MOD_FIELDS.find((m) => m.id === id)?.label || id)).join(", ");
}

// Everything staff can do to one account: look at the profile, award / revoke
// badges, clear or lock parts of the profile, hide it, and read the history.
export function AccountManager({ id, perms, catalog, onClose, onChanged }) {
  const canAnyBadge = hasPermission(perms, "badges.award") || [...perms].some((p) => p.startsWith("badges.award:"));
  const canClear = hasPermission(perms, "profiles.moderate");
  const canRestrict = hasPermission(perms, "profiles.restrict");
  const canHide = hasPermission(perms, "profiles.hide");
  const canModerate = canClear || canRestrict || canHide;

  const tabs = [
    { id: "profile", label: "Profile" },
    ...(canAnyBadge ? [{ id: "badges", label: "Badges" }] : []),
    ...(canModerate ? [{ id: "moderation", label: "Moderation" }] : []),
    { id: "history", label: "History" },
  ];
  const [tab, setTab] = useState("profile");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const load = useCallback(async () => {
    const res = await fetch(`/api/staff/accounts/${id}`);
    const json = await res.json().catch(() => ({}));
    if (!res.ok) { setError(json.error || "Couldn't load this account."); return; }
    setData(json);
  }, [id]);
  useEffect(() => { load(); }, [load]);
  // keep the status / last seen fresh while the window is open
  useEffect(() => {
    const idv = setInterval(() => document.visibilityState === "visible" && load(), 15000);
    return () => clearInterval(idv);
  }, [load]);

  // Runs a request, shows its error, reloads this account and the list behind it.
  async function act(url, method, body) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) { setError(json.error || "That didn't work."); return false; }
      await Promise.all([load(), onChanged?.()]);
      return true;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="pf-modal-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pf-modal" role="dialog" aria-modal="true" aria-label="Manage account">
        <div className="pf-modal-head">
          <div>
            <h3>{data ? "@" + data.account.username : "Account"}</h3>
            <small>{data ? `Roblox ID ${data.account.robloxId} · ${data.account.role}` : "Loading…"}</small>
          </div>
          <button className="settings-close" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="settings-tabs">
          {tabs.map((t) => (
            <button key={t.id} className={"settings-tab" + (tab === t.id ? " active" : "")} onClick={() => { setTab(t.id); setError(""); }}>{t.label}</button>
          ))}
        </div>

        <div className="pf-modal-body">
          {error && <div className="auth-error" style={{ marginBottom: 12 }}>{error}</div>}
          {!data ? (
            <p className="auth-hint">{error ? "" : "Loading…"}</p>
          ) : tab === "profile" ? (
            <div className="pf-modal-grid">
              <div>
                <h5 style={{ margin: "0 0 8px" }}>Current state</h5>
                <ModerationState moderation={data.moderation} />
                <p className="auth-hint">Bio: {data.profile.bio ? `“${data.profile.bio}”` : "—"}</p>
                {data.profile.links.length > 0 && <p className="auth-hint">Links: {data.profile.links.map((l) => l.url).join(" · ")}</p>}
                <p className="auth-hint">Visibility: {data.profile.visibility} · Chosen status: {data.profile.status}</p>
                {data.account.lastSeenAt && <p className="auth-hint">Last seen: {new Date(data.account.lastSeenAt).toLocaleString()}</p>}
              </div>
              <ProfileCard card={data.card} variant="compact" />
            </div>
          ) : tab === "badges" ? (
            <BadgesPane data={data} perms={perms} catalog={catalog} busy={busy}
              award={(badgeId, note) => act(`/api/staff/accounts/${id}/badges`, "POST", { badgeId, note })}
              revoke={(badgeId) => act(`/api/staff/accounts/${id}/badges`, "DELETE", { badgeId })} />
          ) : tab === "moderation" ? (
            <ModerationPane data={data} busy={busy} canClear={canClear} canRestrict={canRestrict} canHide={canHide}
              run={(body) => act(`/api/staff/accounts/${id}/moderation`, "POST", body)} />
          ) : (
            <ul className="pf-history">
              {data.history.length === 0 && <li style={{ color: "var(--muted)" }}>Nothing yet.</li>}
              {data.history.map((h) => (
                <li key={h.id}>
                  <b>{ACTION_LABEL[h.action] || h.action}</b>
                  <span>{describe(h)}</span>
                  <span className="when">{h.actor_username || "someone"} · {new Date(h.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function describe(h) {
  const d = h.details || {};
  const parts = [];
  if (d.badge) parts.push(`badge: ${d.badge}`);
  if (d.fields) parts.push(`fields: ${fieldLabels(d.fields)}`);
  if (d.until) parts.push(`until ${new Date(d.until).toLocaleDateString()}`);
  if (d.note) parts.push(`note: ${d.note}`);
  if (d.reason) parts.push(`reason: ${d.reason}`);
  return parts.join(" · ");
}

function ModerationState({ moderation }) {
  const r = moderation.restriction;
  return (
    <>
      {r && (
        <div className="pf-state-line">
          Locked: {fieldLabels(r.fields)}{r.until ? ` until ${new Date(r.until).toLocaleString()}` : " (until lifted)"} — “{r.reason}” by {r.by}
        </div>
      )}
      {moderation.hidden && <div className="pf-state-line">Hidden from members — “{moderation.hidden.reason}” by {moderation.hidden.by}</div>}
      {!r && !moderation.hidden && <p className="auth-hint">No moderation actions in force.</p>}
    </>
  );
}

function BadgesPane({ data, perms, catalog, busy, award, revoke }) {
  const owned = new Set(data.badges.map((b) => b.id));
  const awardable = catalog.filter((b) => canAwardBadge(perms, b.slug));
  const available = awardable.filter((b) => !owned.has(b.id));
  const [badgeId, setBadgeId] = useState("");
  const [note, setNote] = useState("");

  return (
    <div className="pf-modal-grid">
      <div>
        <div className="pf-mod-block">
          <h5>Award a badge</h5>
          {available.length === 0 ? (
            <p>{awardable.length === 0 ? "You don't have permission to award any badge in the catalog." : "This person already has every badge you can award."}</p>
          ) : (
            <>
              <select value={badgeId} onChange={(e) => setBadgeId(e.target.value)}>
                <option value="">Choose a badge…</option>
                {available.map((b) => <option key={b.id} value={b.id}>{(b.icon && !/^http/.test(b.icon) ? b.icon + " " : "") + b.name}</option>)}
              </select>
              <input type="text" maxLength={200} placeholder="Optional note (why they earned it)" value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn btn-amber btn-sm" disabled={!badgeId || busy} onClick={async () => { if (await award(badgeId, note)) { setBadgeId(""); setNote(""); } }}>Award badge</button>
            </>
          )}
        </div>

        <h5 style={{ margin: "0 0 8px" }}>Badges they have ({data.badges.length})</h5>
        {data.badges.length === 0 && <p className="auth-hint">None yet.</p>}
        {data.badges.map((b) => {
          const can = canAwardBadge(perms, b.slug);
          return (
            <div className="pf-badge-toggle" key={b.id}>
              <span>
                <BadgeChip badge={b} />
                <span className="pf-upload-note" style={{ display: "block", marginTop: 4 }}>
                  by {b.awardedBy || "database"} · {new Date(b.awardedAt).toLocaleDateString()}{b.note ? ` · ${b.note}` : ""}
                </span>
              </span>
              <button className="btn btn-danger btn-sm" disabled={!can || busy} title={can ? "" : "You can't revoke this badge"}
                onClick={() => confirm(`Revoke “${b.name}”?`) && revoke(b.id)}>Revoke</button>
            </div>
          );
        })}
      </div>
      <ProfileCard card={data.card} variant="compact" />
    </div>
  );
}

function ModerationPane({ data, busy, canClear, canRestrict, canHide, run }) {
  const [clearFields, setClearFields] = useState([]);
  const [clearReason, setClearReason] = useState("");
  const [lockFields, setLockFields] = useState([]);
  const [duration, setDuration] = useState("7d");
  const [lockReason, setLockReason] = useState("");
  const [hideReason, setHideReason] = useState("");

  const toggle = (list, setList, v) => setList(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const restriction = data.moderation.restriction;
  const hidden = data.moderation.hidden;

  return (
    <div className="pf-modal-grid">
      <div>
        <ModerationState moderation={data.moderation} />

        {canClear && (
          <div className="pf-mod-block">
            <h5>Clear content</h5>
            <p>Resets the selected parts to empty (pictures are deleted from storage). The user is told why. They can fill them in again unless you also lock them.</p>
            <div className="pf-checks">
              {MOD_FIELDS.map((f) => (
                <label key={f.id}><input type="checkbox" checked={clearFields.includes(f.id)} onChange={() => toggle(clearFields, setClearFields, f.id)} />{f.label}</label>
              ))}
            </div>
            <input type="text" maxLength={300} placeholder="Reason (required, shown to the user)" value={clearReason} onChange={(e) => setClearReason(e.target.value)} />
            <button className="btn btn-danger btn-sm" disabled={busy || !clearFields.length || clearReason.trim().length < 3}
              onClick={async () => { if (confirm("Clear the selected parts of this profile?") && (await run({ action: "clear", fields: clearFields, reason: clearReason }))) { setClearFields([]); setClearReason(""); } }}>
              Clear selected
            </button>
          </div>
        )}

        {canRestrict && (
          <div className="pf-mod-block">
            <h5>Restrict editing</h5>
            <p>Locked parts can't be changed or uploaded by the user. Great after a clear, so it doesn't come straight back.</p>
            <div className="pf-checks">
              <label style={{ gridColumn: "1/-1", fontWeight: 600 }}>
                <input type="checkbox" checked={lockFields.includes("all")} onChange={() => setLockFields(lockFields.includes("all") ? [] : ["all"])} />Everything
              </label>
              {MOD_FIELDS.map((f) => (
                <label key={f.id}><input type="checkbox" disabled={lockFields.includes("all")} checked={lockFields.includes("all") || lockFields.includes(f.id)} onChange={() => toggle(lockFields, setLockFields, f.id)} />{f.label}</label>
              ))}
            </div>
            <select value={duration} onChange={(e) => setDuration(e.target.value)}>
              {LOCK_DURATIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
            </select>
            <input type="text" maxLength={300} placeholder="Reason (required, shown to the user)" value={lockReason} onChange={(e) => setLockReason(e.target.value)} />
            <div className="pf-row">
              <button className="btn btn-amber btn-sm" disabled={busy || !lockFields.length || lockReason.trim().length < 3}
                onClick={async () => { if (await run({ action: "restrict", fields: lockFields, duration, reason: lockReason })) { setLockFields([]); setLockReason(""); } }}>
                {restriction ? "Replace restriction" : "Apply restriction"}
              </button>
              {restriction && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run({ action: "unrestrict" })}>Lift restriction</button>}
            </div>
          </div>
        )}

        {canHide && (
          <div className="pf-mod-block">
            <h5>Profile visibility</h5>
            <p>A hidden profile disappears for everyone except the owner and staff who can view hidden profiles. The owner keeps their badges.</p>
            {hidden ? (
              <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run({ action: "unhide" })}>Make profile visible again</button>
            ) : (
              <>
                <input type="text" maxLength={300} placeholder="Reason (required, shown to the user)" value={hideReason} onChange={(e) => setHideReason(e.target.value)} />
                <button className="btn btn-danger btn-sm" disabled={busy || hideReason.trim().length < 3}
                  onClick={async () => { if (await run({ action: "hide", reason: hideReason })) setHideReason(""); }}>Hide profile</button>
              </>
            )}
          </div>
        )}
      </div>
      <ProfileCard card={data.card} variant="compact" />
    </div>
  );
}
