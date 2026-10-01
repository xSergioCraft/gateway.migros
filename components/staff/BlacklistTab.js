"use client";

import { useEffect, useState } from "react";

export function BlacklistTab() {
  const [entries, setEntries] = useState(null);
  const [forms, setForms] = useState([]);
  const [form, setForm] = useState({ matchType: "role", matchValue: "", scope: "all", formSlugs: new Set() });

  useEffect(() => { load(); }, []);

  async function load() {
    const [blacklistRes, formsRes] = await Promise.all([
      fetch("/api/staff/blacklist"),
      fetch("/api/staff/forms-list"),
    ]);
    const blacklistData = await blacklistRes.json();
    const formsData = await formsRes.json();
    setEntries(blacklistData.blacklist || []);
    setForms(formsData.forms || []);
  }

  function toggleSlug(slug) {
    setForm((f) => {
      const next = new Set(f.formSlugs);
      if (next.has(slug)) next.delete(slug); else next.add(slug);
      return { ...f, formSlugs: next };
    });
  }

  async function add(e) {
    e.preventDefault();
    const res = await fetch("/api/staff/blacklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matchType: form.matchType,
        matchValue: form.matchValue,
        scope: form.scope,
        formSlugs: [...form.formSlugs],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't add entry: " + (data.error || "unknown error"));
      return;
    }
    setForm({ matchType: form.matchType, matchValue: "", scope: "all", formSlugs: new Set() });
    await load();
  }

  async function remove(id) {
    const res = await fetch(`/api/staff/blacklist/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      alert("Couldn't remove entry: " + (data.error || "unknown error"));
      return;
    }
    await load();
  }

  if (entries === null) return <p className="auth-hint">Loading...</p>;

  return (
    <div>
      <p className="auth-hint">Blocked people/roles can't submit an application to the form(s) below - the button is hidden and the server refuses it either way.</p>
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
          <label>Scope</label>
          <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
            <option value="all">All forms</option>
            <option value="specific">Specific form(s) only</option>
          </select>
        </div>

        {form.scope === "specific" && (
          <div className="field-sm">
            <label>Which form(s)</label>
            <div className="permission-group">
              {forms.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--muted)" }}>No forms created yet.</div>
              ) : (
                forms.map((f) => (
                  <label key={f.slug} className="permission-checkbox">
                    <input type="checkbox" checked={form.formSlugs.has(f.slug)} onChange={() => toggleSlug(f.slug)} />
                    {f.title}
                  </label>
                ))
              )}
            </div>
          </div>
        )}

        <button className="btn btn-primary" style={{ marginTop: 14 }}>Add to blacklist</button>
      </form>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Type</th><th>Value</th><th>Scope</th><th></th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{e.match_type === "role" ? "Role" : "Username"}</td>
                <td>{e.match_value}</td>
                <td>
                  {e.scope === "all"
                    ? <span className="tag">All forms</span>
                    : (e.form_slugs || []).map((slug) => {
                        const f = forms.find((x) => x.slug === slug);
                        return <span className="tag" key={slug} style={{ marginRight: 6, marginBottom: 4, display: "inline-block" }}>{f?.title || slug}</span>;
                      })}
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
