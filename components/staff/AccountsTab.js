"use client";

import { useEffect, useState } from "react";

export function AccountsTab({ canReset, canDelete }) {
  const [accounts, setAccounts] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [pendingUsername, setPendingUsername] = useState("");
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [createdAccount, setCreatedAccount] = useState(null);
  const [createError, setCreateError] = useState("");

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
    if (!confirm(`Reset the Gateway password for @${username}? They'll need to verify their Roblox bio again and choose a new password. Everything else (applications, LOA history, sessions, linked Discord) stays exactly as-is.`)) return;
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

  async function deleteAccount(id, username) {
    if (!confirm(`Permanently delete @${username}'s Gateway account? Their applications, LOA requests, and session sign-ups will also be deleted. This cannot be undone.`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/accounts/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        alert("Couldn't delete account: " + (data.error || "unknown error"));
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function createAccount(event) {
    event.preventDefault();
    const username = newUsername.trim();
    if (!username) {
      setCreateError("Enter a Roblox username.");
      return;
    }
    setCreateError("");
    setPendingUsername(username);
  }

  async function confirmCreateAccount() {
    setCreatingAccount(true);
    setCreateError("");
    setCreatedAccount(null);
    try {
      const res = await fetch("/api/staff/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: pendingUsername, confirmedTemporaryPassword: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Couldn't create account.");
        return;
      }
      setNewUsername("");
      setPendingUsername("");
      setCreatedAccount(data);
      await load();
    } catch {
      setCreateError("Network error. The account may not have been created; refresh the list before retrying.");
    } finally {
      setCreatingAccount(false);
    }
  }

  if (accounts === null) return <p className="auth-hint">Loading...</p>;

  const filtered = accounts.filter((a) => a.roblox_username.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      {canReset && <p className="auth-hint">
        For people who lost access to their account or forgot their password. Resetting only clears their password
        and verification status - applications, LOA
        history, session sign-ups, and their linked Discord ID are untouched. They'll create a new random
        bio-code check for the same Roblox account and choose a new password.
      </p>}
      {canReset && <div className="app-list" style={{ marginBottom: 20 }}>
        <h4>Create an account</h4>
        <p className="auth-hint">
          Create a Gateway account for a Roblox username. Share the temporary password securely; the user must replace it after logging in.
        </p>
        <form onSubmit={createAccount}>
          <div className="field-sm" style={{ maxWidth: 360 }}>
            <label>Roblox username</label>
            <input
              required
              value={newUsername}
              onChange={(event) => setNewUsername(event.target.value)}
              disabled={creatingAccount || !!pendingUsername}
            />
          </div>
          <button className="btn btn-primary btn-sm" disabled={creatingAccount || !!pendingUsername}>
            Continue to player confirmation
          </button>
        </form>
        {pendingUsername && (
          <div className="posting-form" role="group" aria-labelledby="temporary-password-consent-title" style={{ marginTop: 16, maxWidth: 560 }}>
            <h4 id="temporary-password-consent-title">Player confirmation required</h4>
            <p className="auth-hint">
              For the player: confirm that you want a Gateway account created for <strong>@{pendingUsername}</strong>.
              Staff will give you a temporary password, and you must choose a new password the first time you log in.
            </p>
            <div className="staff-actions">
              <button type="button" className="btn btn-ghost btn-sm" disabled={creatingAccount} onClick={() => setPendingUsername("")}>
                No, go back
              </button>
              <button type="button" className="btn btn-primary btn-sm" disabled={creatingAccount} onClick={confirmCreateAccount}>
                {creatingAccount ? "Creating..." : "Yes, create my account"}
              </button>
            </div>
          </div>
        )}
        {createError && <div className="auth-error" style={{ marginTop: 12 }}>{createError}</div>}
        {createdAccount && (
          <div className="auth-hint" style={{ marginTop: 12 }}>
            Account created for <strong>@{createdAccount.username}</strong>. Show this temporary password to the user
            now; it will not be shown again after leaving this page.
            <div className="field-sm" style={{ maxWidth: 420, marginTop: 8 }}>
              <label>Temporary password</label>
              <input
                readOnly
                value={createdAccount.temporaryPassword}
                onClick={(event) => event.currentTarget.select()}
                aria-label="Temporary password"
              />
            </div>
          </div>
        )}
      </div>}
      {loadError && <div className="auth-error">{loadError}</div>}
      <div className="field-sm" style={{ maxWidth: 320, marginBottom: 16 }}>
        <input placeholder="Search by username..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr>
              <th>Username</th><th>Roblox ID</th><th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id}>
                <td>@{a.roblox_username}</td>
                <td className="mono">{a.roblox_id}</td>
                <td>
                  {a.verified
                    ? <span className="tag">verified</span>
                    : <span className="tag" style={{ background: "rgba(196,72,60,.12)", color: "var(--red)" }}>not verified</span>}
                  {a.force_password_change && <span className="tag" style={{ marginLeft: 6 }}>password change required</span>}
                </td>
                <td>
                  <div className="staff-actions">
                    {canReset && <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => resetVerification(a.id, a.roblox_username)}>
                      Reset verification
                    </button>}
                    {canDelete && <button className="btn btn-danger btn-sm" disabled={busyId === a.id} onClick={() => deleteAccount(a.id, a.roblox_username)}>
                      Delete account
                    </button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
