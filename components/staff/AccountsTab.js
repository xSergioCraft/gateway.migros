"use client";

import { useEffect, useMemo, useState } from "react";
import { hasPermission } from "@/lib/permissions";
import { MOD_FIELDS, PRESENCE_LABEL } from "@/lib/profile";
import { BadgeChip, UserAvatar } from "@/components/profile/ProfileCard";
import { AccountManager } from "./AccountManager";
import { BadgeCatalog } from "./BadgeCatalog";

const FILTERS = [
  { id: "all", label: "All accounts" },
  { id: "online", label: "Online now" },
  { id: "badges", label: "With badges" },
  { id: "restricted", label: "Profile restricted" },
  { id: "hidden", label: "Profile hidden" },
  { id: "unverified", label: "Not verified" },
];

export function AccountsTab({ permissions }) {
  const perms = permissions instanceof Set ? permissions : new Set(permissions || []);
  const canReset = hasPermission(perms, "accounts.reset_verification");

  const [section, setSection] = useState("accounts");
  const [accounts, setAccounts] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [managing, setManaging] = useState(null);
  const [catalog, setCatalog] = useState([]);

  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => { load(); loadCatalog(); }, []);

  // Statuses change while staff are looking at the list, so refresh it every
  // 15 s (and when the tab comes back into focus) instead of only on open.
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && load();
    const id = setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, []);

  async function load() {
    setLoadError("");
    const res = await fetch("/api/staff/accounts");
    const data = await res.json();
    if (!res.ok) {
      setLoadError(data.error || "Couldn't load accounts.");
      setAccounts([]);
      return;
    }
    setAccounts(data.accounts || []);
    setUpdatedAt(new Date());
  }

  async function loadCatalog() {
    const res = await fetch("/api/staff/badges");
    const data = await res.json().catch(() => ({}));
    if (res.ok) setCatalog(data.badges || []);
  }

  async function resetVerification(id, username) {
    if (!confirm(`Reset verification for @${username}? They'll need to redo the Roblox bio code and set a new password. Everything else (applications, LOA history, sessions, linked Discord) stays exactly as-is.`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/accounts/${id}/reset-verification`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        alert("Couldn't reset: " + (data.error || "unknown error"));
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (accounts || []).filter((a) => {
      if (q && !(a.roblox_username.toLowerCase().includes(q) || (a.displayName || "").toLowerCase().includes(q) || a.roblox_id.includes(q))) return false;
      switch (filter) {
        case "online": return a.presence !== "offline";
        case "badges": return a.badges.length > 0;
        case "restricted": return a.lockedFields.length > 0;
        case "hidden": return a.hidden;
        case "unverified": return !a.verified;
        default: return true;
      }
    });
  }, [accounts, search, filter]);

  if (accounts === null) return <p className="auth-hint">Loading...</p>;

  return (
    <div>
      <div className="pf-subtabs">
        <button className={"tab-btn" + (section === "accounts" ? " active" : "")} style={{ flex: "none", padding: "8px 16px" }} onClick={() => setSection("accounts")}>Accounts</button>
        <button className={"tab-btn" + (section === "badges" ? " active" : "")} style={{ flex: "none", padding: "8px 16px" }} onClick={() => { setSection("badges"); loadCatalog(); }}>Badge catalog</button>
      </div>

      {section === "badges" ? (
        <BadgeCatalog perms={perms} badges={catalog} reload={loadCatalog} />
      ) : (
        <>
          <p className="auth-hint">
            Open an account to see its profile, award or revoke badges and moderate what's on it. Every action is
            written to the Logs with your name.{canReset && " “Reset verification” is for people who lost access: it only clears their password and verification, nothing else."}
          </p>
          {loadError && <div className="auth-error">{loadError}</div>}

          <div className="pf-toolbar">
            <input placeholder="Search username, display name or Roblox ID…" style={{ minWidth: 260 }} value={search} onChange={(e) => setSearch(e.target.value)} />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter accounts">
              {FILTERS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
            <span className="auth-hint" style={{ margin: 0 }}>{filtered.length} of {accounts.length}</span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={load}>Refresh</button>
            {updatedAt && <span className="auth-hint" style={{ margin: 0 }}>Auto-updates every 15 s · last {updatedAt.toLocaleTimeString()}</span>}
          </div>

          <div className="staff-table-wrap">
            <table className="staff-table">
              <thead><tr><th>User</th><th>Status</th><th>Badges</th><th>Profile</th><th></th></tr></thead>
              <tbody>
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div className="pf-user-cell">
                        <UserAvatar src={a.customAvatarUrl} name={a.displayName || a.roblox_username} size={34} />
                        <span>
                          <b>{a.displayName || "@" + a.roblox_username}</b>
                          <small>{a.displayName ? "@" + a.roblox_username + " · " : ""}<span className="mono">{a.roblox_id}</span></small>
                        </span>
                      </div>
                    </td>
                    <td>
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 7, fontSize: 12.5 }}>
                        <i className={"pf-dot pf-dot-" + a.presence} style={{ position: "static", display: "inline-block", width: 10, height: 10, border: 0 }} />
                        {PRESENCE_LABEL[a.presence]}
                      </span>
                      {!a.verified && <div><span className="pf-flag">not verified</span></div>}
                    </td>
                    <td>
                      <div className="pf-mini-badges">
                        {a.badges.length === 0 ? <span style={{ color: "var(--muted)", fontSize: 12 }}>—</span> : a.badges.map((b) => <BadgeChip key={b.id} badge={b} />)}
                      </div>
                    </td>
                    <td>
                      {a.hidden && <span className="pf-flag">hidden</span>}
                      {a.lockedFields.length > 0 && (
                        <span className="pf-flag" title={a.lockedFields.map((id) => MOD_FIELDS.find((m) => m.id === id)?.label).join(", ")}>
                          locked{a.restrictedUntil ? " until " + new Date(a.restrictedUntil).toLocaleDateString() : ""}
                        </span>
                      )}
                      {!a.hidden && a.lockedFields.length === 0 && <span className="pf-flag pf-flag-soft">normal</span>}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <button className="btn btn-amber btn-sm" onClick={() => setManaging(a.id)}>Manage</button>{" "}
                      {canReset && (
                        <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => resetVerification(a.id, a.roblox_username)}>
                          Reset verification
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>No accounts match.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}

      {managing && (
        <AccountManager
          id={managing}
          perms={perms}
          catalog={catalog}
          onClose={() => setManaging(null)}
          onChanged={load}
        />
      )}
    </div>
  );
}
