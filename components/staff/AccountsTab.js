"use client";

import { useEffect, useState } from "react";

export function AccountsTab() {
  const [accounts, setAccounts] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => { load(); }, []);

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

  if (accounts === null) return <p className="auth-hint">Loading...</p>;

  const filtered = accounts.filter((a) => a.roblox_username.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <p className="auth-hint">
        For people who lost access to their account (forgot their password, or the code never made it into their
        Roblox bio correctly). Resetting only clears their password and verification status - applications, LOA
        history, session sign-ups, and their linked Discord ID are untouched. They'll see "Create account" again
        and go through the bio-code step once more to set a new password.
      </p>
      {loadError && <div className="auth-error">{loadError}</div>}
      <div className="field-sm" style={{ maxWidth: 320, marginBottom: 16 }}>
        <input placeholder="Search by username..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Username</th><th>Roblox ID</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id}>
                <td>@{a.roblox_username}</td>
                <td className="mono">{a.roblox_id}</td>
                <td>{a.verified ? <span className="tag">verified</span> : <span className="tag" style={{ background: "rgba(196,72,60,.12)", color: "var(--red)" }}>not verified</span>}</td>
                <td>
                  <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => resetVerification(a.id, a.roblox_username)}>
                    Reset verification
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
