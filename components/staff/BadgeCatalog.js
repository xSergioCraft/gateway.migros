"use client";

import { useRef, useState } from "react";
import { hasPermission } from "@/lib/permissions";
import { BADGE_DISPLAYS, badgeIsImage, slugify } from "@/lib/profile";
import { uploadImage } from "@/lib/mediaClient";
import { BadgeChip } from "@/components/profile/ProfileCard";

const BLANK = { id: null, name: "", description: "", icon: "", color: "#E2A63B", display: "both", sort_order: 100 };

export function BadgeCatalog({ perms, badges, reload }) {
  const canManage = hasPermission(perms, "badges.manage");
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef(null);
  const editing = !!form.id;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  async function pickImage(file) {
    if (!file) return;
    setError("");
    try {
      const url = await uploadImage({ endpoint: "/api/staff/badges/upload", file, maxBytes: 2 * 1024 * 1024 });
      set({ icon: url });
    } catch (err) {
      setError(err.message);
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = { name: form.name, description: form.description, icon: form.icon, color: form.color, display: form.display, sort_order: form.sort_order };
      const res = await fetch(editing ? `/api/staff/badges/${form.id}` : "/api/staff/badges", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Couldn't save the badge."); return; }
      setForm(BLANK);
      await reload();
    } finally {
      setBusy(false);
    }
  }

  async function remove(b) {
    if (!confirm(`Delete “${b.name}”? It is removed from the ${b.holders} account(s) that have it.`)) return;
    const res = await fetch(`/api/staff/badges/${b.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { alert(data.error || "Couldn't delete."); return; }
    if (form.id === b.id) setForm(BLANK);
    await reload();
  }

  const preview = { ...form, name: form.name || "Badge name", slug: "preview" };

  return (
    <div>
      <p className="auth-hint">
        Badges show on profiles as an icon, a text tag, or both. Awarding them happens in each account (Manage → Badges)
        or straight in the database — see <span className="mono">schema_profiles.sql</span>.
      </p>
      {error && <div className="auth-error">{error}</div>}

      {canManage ? (
        <form className="pf-badge-form" onSubmit={submit}>
          <div className="pf-mod-block">
            <h5>{editing ? "Edit badge" : "Create a badge"}</h5>
            <div className="pf-form-grid" style={{ marginTop: 10 }}>
              <div><label>Name</label><input required minLength={2} maxLength={32} value={form.name} onChange={(e) => set({ name: e.target.value })} /></div>
              <div><label>Order (low first)</label><input type="number" min={0} max={9999} value={form.sort_order} onChange={(e) => set({ sort_order: e.target.value })} /></div>
              <div className="full"><label>Description (shown on hover)</label><input maxLength={120} value={form.description} onChange={(e) => set({ description: e.target.value })} /></div>
              <div>
                <label>Icon</label>
                <div className="pf-icon-pick">
                  <input maxLength={8} placeholder="🏅" disabled={badgeIsImage(form.icon)} value={badgeIsImage(form.icon) ? "" : form.icon} onChange={(e) => set({ icon: e.target.value })} />
                  <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => pickImage(e.target.files?.[0])} />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>Image…</button>
                  {form.icon && <button type="button" className="btn btn-ghost btn-sm" onClick={() => set({ icon: "" })}>Clear</button>}
                </div>
              </div>
              <div><label>Color</label><input type="color" style={{ height: 36, padding: 2 }} value={form.color} onChange={(e) => set({ color: e.target.value })} /></div>
              <div className="full">
                <label>Shown as</label>
                <select value={form.display} onChange={(e) => set({ display: e.target.value })}>
                  {BADGE_DISPLAYS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
                </select>
              </div>
            </div>
            {!editing && form.name && <p className="auth-hint" style={{ marginTop: 10, marginBottom: 0 }}>Slug (used by scoped whitelist permissions, fixed once created): <span className="mono">{slugify(form.name)}</span></p>}
            <div className="pf-row" style={{ marginTop: 12 }}>
              <button className="btn btn-amber btn-sm" disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create badge"}</button>
              {editing && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(BLANK)}>Cancel</button>}
            </div>
          </div>
          <div className="pf-mod-block">
            <h5>Preview</h5>
            <div className="pf-badge-preview" style={{ marginTop: 10 }}>
              <BadgeChip badge={preview} />
              <BadgeChip badge={{ ...preview, display: "icon" }} />
              <BadgeChip badge={{ ...preview, display: "tag" }} />
            </div>
          </div>
        </form>
      ) : (
        <p className="auth-hint">You can see the catalog, but creating or editing badges needs the “Create, edit and delete badges” permission.</p>
      )}

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Badge</th><th>Description</th><th>Holders</th><th>Slug</th><th></th></tr></thead>
          <tbody>
            {badges.map((b) => (
              <tr key={b.id}>
                <td><BadgeChip badge={b} /></td>
                <td style={{ color: "var(--muted)" }}>{b.description || "—"}</td>
                <td>{b.holders}</td>
                <td className="mono">{b.slug}</td>
                <td style={{ whiteSpace: "nowrap" }}>
                  {canManage && (
                    <>
                      <button className="btn btn-ghost btn-sm" onClick={() => { setForm({ id: b.id, name: b.name, description: b.description, icon: b.icon, color: b.color, display: b.display, sort_order: b.sort_order }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Edit</button>{" "}
                      <button className="btn btn-danger btn-sm" onClick={() => remove(b)}>Delete</button>
                    </>
                  )}
                </td>
              </tr>
            ))}
            {badges.length === 0 && <tr><td colSpan={5} style={{ color: "var(--muted)" }}>No badges yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
