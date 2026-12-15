"use client";

import { useEffect, useState } from "react";

export function WhitelistTab() {
  const [entries, setEntries] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [forms, setForms] = useState([]);
  const [badges, setBadges] = useState([]);
  const [form, setForm] = useState({ matchType: "role", matchValue: "", permissions: new Set() });

  useEffect(() => { load(); }, []);

  async function load() {
    const [whitelistRes, formsRes] = await Promise.all([
      fetch("/api/staff/whitelist"),
      fetch("/api/staff/forms-list"),
    ]);
    const whitelistData = await whitelistRes.json();
    const formsData = await formsRes.json();
    setEntries(whitelistData.whitelist || []);
    setCatalog(whitelistData.catalog || []);
    setForms(formsData.forms || []);
    setBadges(whitelistData.badges || []);
  }

  function togglePerm(key) {
    setForm((f) => {
      const next = new Set(f.permissions);
      if (next.has(key)) next.delete(key); else next.add(key);
      return { ...f, permissions: next };
    });
  }

  async function add(e) {
    e.preventDefault();
    const res = await fetch("/api/staff/whitelist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchType: form.matchType, matchValue: form.matchValue, permissions: [...form.permissions] }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't add entry: " + (data.error || "unknown error"));
      return;
    }
    setForm({ matchType: form.matchType, matchValue: "", permissions: new Set() });
    await load();
  }

  async function remove(id) {
    const res = await fetch(`/api/staff/whitelist/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      alert("Couldn't remove entry: " + (data.error || "unknown error"));
      return;
    }
    await load();
  }

  if (entries === null) return <p className="auth-hint">Loading...</p>;

  const groups = [...new Set(catalog.map((p) => p.group))];

  function labelForPermission(key) {
    if (key.startsWith("forms.manage:")) {
      const slug = key.slice("forms.manage:".length);
      const f = forms.find((x) => x.slug === slug);
      return `Form: ${f?.title || slug}`;
    }
    const appMatch = key.match(/^applications\.(view|decide|delete):(.+)/);
    if (appMatch) {
      const [, action, slug] = appMatch;
      const f = forms.find((x) => x.slug === slug);
      const actionLabel = { view: "View", decide: "Decide", delete: "Delete" }[action];
      return `${f?.title || slug} — ${actionLabel}`;
    }
    if (key.startsWith("badges.award:")) {
      const slug = key.slice("badges.award:".length);
      const b = badges.find((x) => x.slug === slug);
      return `Award badge: ${b?.name || slug}`;
    }
    const p = catalog.find((c) => c.key === key);
    return p?.label || key;
  }

  return (
    <div>
      <form onSubmit={add} style={{ marginBottom: 24 }}>
        <div className="posting-grid" style={{ marginBottom: 14 }}>
          <div className="field-sm">
            <label>Type</label>
            <select value={form.matchType} onChange={(e) => setForm({ ...form, matchType: e.target.value })}>
              <option value="role">Group role</option>
              <option value="username">Username</option>
            </select>
          </div>
          <div className="field-sm">
            <label>{form.matchType === "role" ? "Exact role name" : "Roblox username"}</label>
            <input value={form.matchValue} onChange={(e) => setForm({ ...form, matchValue: e.target.value })} required />
          </div>
        </div>

        <div className="field-sm">
          <label>Permissions</label>
          <div className="permission-groups">
            {groups.map((group) => (
              <div className="permission-group" key={group}>
                <div className="permission-group-title">{group}</div>
                {catalog.filter((p) => p.group === group).map((p) => (
                  <label key={p.key} className="permission-checkbox">
                    <input type="checkbox" checked={form.permissions.has(p.key)} onChange={() => togglePerm(p.key)} />
                    {p.label}
                  </label>
                ))}

                {group === "Forms" && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed var(--line)" }}>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 6 }}>
                      Or grant access to specific forms only (instead of "All forms" above):
                    </div>
                    {forms.length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>No forms created yet.</div>
                    ) : (
                      forms.map((f) => {
                        const key = `forms.manage:${f.slug}`;
                        return (
                          <label key={key} className="permission-checkbox">
                            <input type="checkbox" checked={form.permissions.has(key)} onChange={() => togglePerm(key)} />
                            {f.title}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}

                {group === "Badges" && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed var(--line)" }}>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 6 }}>
                      Or allow awarding / revoking only specific badges (instead of "ANY badge" above):
                    </div>
                    {badges.length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>No badges created yet.</div>
                    ) : (
                      badges.map((b) => {
                        const key = `badges.award:${b.slug}`;
                        return (
                          <label key={key} className="permission-checkbox">
                            <input type="checkbox" checked={form.permissions.has(key)} onChange={() => togglePerm(key)} />
                            {b.name}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}

                {group === "Applications" && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed var(--line)" }}>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 6 }}>
                      Or grant specific actions for one form's applications only (instead of the "all forms" checkboxes above):
                    </div>
                    {forms.length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>No forms created yet.</div>
                    ) : (
                      forms.map((f) => (
                        <div key={f.slug} style={{ marginBottom: 8 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{f.title}</div>
                          <div style={{ display: "flex", gap: 14 }}>
                            {["view", "decide", "delete"].map((action) => {
                              const key = `applications.${action}:${f.slug}`;
                              return (
                                <label key={key} className="permission-checkbox" style={{ marginBottom: 0 }}>
                                  <input type="checkbox" checked={form.permissions.has(key)} onChange={() => togglePerm(key)} />
                                  {action === "view" ? "View" : action === "decide" ? "Decide" : "Delete"}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <button className="btn btn-primary" style={{ marginTop: 14 }}>Add to whitelist</button>
      </form>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Type</th><th>Value</th><th>Permissions</th><th></th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{e.match_type === "role" ? "Role" : "Username"}</td>
                <td>{e.match_value}</td>
                <td>
                  {(e.permissions || []).map((key) => (
                    <span className="tag" key={key} style={{ marginRight: 6, marginBottom: 4, display: "inline-block" }}>{labelForPermission(key)}</span>
                  ))}
                </td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => remove(e.id)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
