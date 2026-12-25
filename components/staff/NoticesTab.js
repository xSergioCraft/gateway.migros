"use client";

import { useState } from "react";

export function NoticesTab() {
  const [audience, setAudience] = useState("everyone");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [roles, setRoles] = useState("");
  const [usernames, setUsernames] = useState("");
  const [saving, setSaving] = useState(false);

  async function send(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/staff/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audience,
          title,
          message,
          roles: roles.split(/[\n,]/).map((item) => item.trim()).filter(Boolean),
          usernames: usernames.split(/[\n,]/).map((item) => item.trim()).filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert("Couldn't send notice: " + (data.error || "unknown error"));
        return;
      }
      setTitle("");
      setMessage("");
      setRoles("");
      setUsernames("");
      alert("Notice sent.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <form onSubmit={send}>
        <div className="posting-grid" style={{ marginBottom: 14 }}>
          <div className="field-sm">
            <label htmlFor="notice-audience">Send to</label>
            <select id="notice-audience" value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option value="everyone">Everyone</option>
              <option value="roles">Specific roles</option>
              <option value="users">Specific persons</option>
              <option value="selected">Roles and persons</option>
            </select>
          </div>
          <div className="field-sm">
            <label htmlFor="notice-title">Title</label>
            <input id="notice-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
          </div>
        </div>

        {(audience === "roles" || audience === "selected") && (
          <div className="field-sm">
            <label htmlFor="notice-roles">Role names</label>
            <textarea id="notice-roles" value={roles} onChange={(e) => setRoles(e.target.value)} placeholder={"One role per line or comma-separated"} required />
          </div>
        )}
        {(audience === "users" || audience === "selected") && (
          <div className="field-sm">
            <label htmlFor="notice-usernames">Roblox usernames</label>
            <textarea id="notice-usernames" value={usernames} onChange={(e) => setUsernames(e.target.value)} placeholder={"One username per line or comma-separated"} required />
          </div>
        )}
        <div className="field-sm">
          <label htmlFor="notice-message">Notice</label>
          <textarea id="notice-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={5000} required />
        </div>
        <button className="btn btn-primary" style={{ marginTop: 8 }} disabled={saving}>
          {saving ? "Sending..." : "Send notice"}
        </button>
      </form>

    </div>
  );
}