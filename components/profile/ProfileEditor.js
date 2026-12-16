"use client";

import { useMemo, useRef, useState } from "react";
import {
  ACCENT_SWATCHES, BANNER_SWATCHES, LIMITS, PRESENCE_LABEL, PRONOUN_PRESETS, STATUSES, VISIBILITY,
  cleanLinks, DEFAULT_PROFILE,
} from "@/lib/profile";
import { uploadImage } from "@/lib/mediaClient";
import { BadgeChip, ProfileCard } from "./ProfileCard";

const QUICK_EMOJI = ["😀", "🛒", "📦", "🎧", "☕", "🔥", "🎉", "💤", "📚", "🚧"];

function clone(v) {
  return JSON.parse(JSON.stringify(v === undefined ? null : v));
}

// Fills anything missing so the form can never crash on an incomplete profile.
function withDefaults(p) {
  const src = p && typeof p === "object" ? p : {};
  return {
    ...DEFAULT_PROFILE,
    ...src,
    customStatus: { ...DEFAULT_PROFILE.customStatus, ...(src.customStatus || {}) },
    show: { ...DEFAULT_PROFILE.show, ...(src.show || {}) },
    links: Array.isArray(src.links) ? src.links : [],
    hiddenBadges: Array.isArray(src.hiddenBadges) ? src.hiddenBadges : [],
  };
}

// Settings -> Profile. Edits a local draft with a live preview; nothing is
// stored until "Save profile". Anything staff locked is disabled with a reason.
export function ProfileEditor({ authUser, onSaved, onClose }) {
  const [saved, setSaved] = useState(() => withDefaults(clone(authUser.profile)));
  const [draft, setDraft] = useState(() => withDefaults(clone(authUser.profile)));
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [message, setMessage] = useState({ type: "", text: "" });
  const avatarInput = useRef(null);
  const bannerInput = useRef(null);

  const mod = { lockedFields: [], ...(authUser.profileMod || {}) };
  const locked = (id) => mod.lockedFields.includes(id);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setShow = (k, v) => setDraft((d) => ({ ...d, show: { ...d.show, [k]: v } }));

  const hiddenBadges = new Set(draft.hiddenBadges);
  const previewCard = {
    username: authUser.username,
    displayName: draft.displayName,
    pronouns: draft.pronouns,
    bio: draft.bio,
    accentColor: draft.accentColor,
    bannerColor: draft.bannerColor,
    bannerUrl: draft.bannerUrl,
    avatarUrl: draft.avatarMode === "custom" && draft.avatarUrl ? draft.avatarUrl : authUser.robloxAvatarUrl,
    presence: draft.show.presence ? (draft.status === "invisible" ? "offline" : draft.status) : null,
    customStatus: draft.customStatus.text || draft.customStatus.emoji ? draft.customStatus : null,
    links: cleanLinks(draft.links),
    role: draft.show.groupRole ? authUser.role : null,
    robloxId: draft.show.robloxId ? authUser.robloxId : null,
    memberSince: draft.show.memberSince ? authUser.createdAt : null,
    badges: draft.show.badges ? (authUser.badges || []).filter((b) => !hiddenBadges.has(b.id)) : [],
  };

  async function upload(kind, file) {
    if (!file) return;
    setUploading(kind);
    setMessage({ type: "", text: "" });
    try {
      const url = await uploadImage({
        endpoint: "/api/account/profile/upload",
        file,
        maxBytes: kind === "avatar" ? LIMITS.avatarBytes : LIMITS.bannerBytes,
        extra: { kind },
      });
      if (kind === "avatar") set({ avatarUrl: url, avatarMode: "custom" });
      else set({ bannerUrl: url });
    } catch (err) {
      setMessage({ type: "error", text: err.message });
    } finally {
      setUploading("");
      if (avatarInput.current) avatarInput.current.value = "";
      if (bannerInput.current) bannerInput.current.value = "";
    }
  }

  async function save() {
    setBusy(true);
    setMessage({ type: "", text: "" });
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: "error", text: data.error || "Couldn't save your profile." });
        return;
      }
      setSaved(withDefaults(clone(data.profile)));
      setDraft(withDefaults(clone(data.profile)));
      setMessage({ type: "ok", text: "Profile saved." });
      await onSaved?.();
    } catch {
      setMessage({ type: "error", text: "Network error." });
    } finally {
      setBusy(false);
    }
  }

  function discard() {
    setDraft(clone(saved));
    setMessage({ type: "", text: "" });
  }

  function resetEverything() {
    if (!confirm("Reset your whole profile to the defaults? (Parts staff locked stay as they are.) You still have to press Save.")) return;
    setDraft((d) => {
      const fresh = clone(DEFAULT_PROFILE);
      for (const [id, keys] of [["name", ["displayName"]], ["pronouns", ["pronouns"]], ["bio", ["bio"]], ["avatar", ["avatarMode", "avatarUrl"]], ["banner", ["bannerUrl", "bannerColor"]], ["status", ["customStatus"]], ["links", ["links"]]]) {
        if (locked(id)) for (const k of keys) fresh[k] = d[k];
      }
      return fresh;
    });
  }

  const untilText = mod.until ? ` until ${new Date(mod.until).toLocaleDateString()}` : "";

  return (
    <div className="pf-editor">
      <div className="pf-editor-form">
        {mod.hidden && (
          <div className="pf-notice"><b>Your profile is hidden by staff.</b> Other members can't see it.{mod.hiddenReason ? ` Reason: ${mod.hiddenReason}` : ""}</div>
        )}
        {mod.lockedFields.length > 0 && (
          <div className="pf-notice">
            <b>Staff restricted parts of your profile{untilText}.</b> Locked sections are greyed out.{mod.reason ? ` Reason: ${mod.reason}` : ""}
          </div>
        )}

        <section>
          <h4>Identity</h4>
          <div className="pf-field">
            <label className="pf-lab" htmlFor="pf-name">Display name <span className="pf-count">{draft.displayName.length}/{LIMITS.displayName}</span></label>
            <input id="pf-name" type="text" maxLength={LIMITS.displayName} placeholder={authUser.username} disabled={locked("name")}
              value={draft.displayName} onChange={(e) => set({ displayName: e.target.value })} />
          </div>

          <div className="pf-field">
            <label className="pf-lab" htmlFor="pf-pron">Pronouns <span className="pf-count">{draft.pronouns.length}/{LIMITS.pronouns}</span></label>
            <div className="pf-chips" style={{ marginBottom: 8 }}>
              {PRONOUN_PRESETS.map((p) => (
                <button key={p} type="button" disabled={locked("pronouns")}
                  className={"pf-chip-btn" + (draft.pronouns === p ? " active" : "")}
                  onClick={() => set({ pronouns: draft.pronouns === p ? "" : p })}>{p}</button>
              ))}
            </div>
            <input id="pf-pron" type="text" maxLength={LIMITS.pronouns} placeholder="…or write your own" disabled={locked("pronouns")}
              value={draft.pronouns} onChange={(e) => set({ pronouns: e.target.value })} />
          </div>

          <div className="pf-field">
            <label className="pf-lab" htmlFor="pf-bio">About me <span className="pf-count">{draft.bio.length}/{LIMITS.bio}</span></label>
            <textarea id="pf-bio" maxLength={LIMITS.bio} disabled={locked("bio")} placeholder="Tell people who you are at Migros."
              value={draft.bio} onChange={(e) => set({ bio: e.target.value })} />
          </div>
        </section>

        <section>
          <h4>Status</h4>
          <div className="pf-status-pick">
            {STATUSES.map((s) => (
              <button key={s.id} type="button" className={"pf-status-opt" + (draft.status === s.id ? " active" : "")} onClick={() => set({ status: s.id })}>
                <span className={"pf-dot pf-dot-" + (s.id === "invisible" ? "offline" : s.id)} />
                <span>{s.label}<small>{s.hint}</small></span>
              </button>
            ))}
          </div>
          <p className="pf-upload-note" style={{ marginTop: 6 }}>
            It switches to {PRESENCE_LABEL.offline.toLowerCase()} on its own a few minutes after you close the site.
          </p>

          <div className="pf-field" style={{ marginTop: 10 }}>
            <label className="pf-lab">Custom status <span className="pf-count">{draft.customStatus.text.length}/{LIMITS.statusText}</span></label>
            <div className="pf-row">
              <input type="text" style={{ width: 64, textAlign: "center", fontSize: 18 }} maxLength={LIMITS.statusEmoji} placeholder="🙂" aria-label="Status emoji"
                disabled={locked("status")} value={draft.customStatus.emoji}
                onChange={(e) => set({ customStatus: { ...draft.customStatus, emoji: e.target.value } })} />
              <input type="text" style={{ flex: 1, minWidth: 140 }} maxLength={LIMITS.statusText} placeholder="What are you up to?"
                disabled={locked("status")} value={draft.customStatus.text}
                onChange={(e) => set({ customStatus: { ...draft.customStatus, text: e.target.value } })} />
            </div>
            <div className="pf-chips" style={{ marginTop: 8 }}>
              {QUICK_EMOJI.map((em) => (
                <button key={em} type="button" className="pf-chip-btn" disabled={locked("status")}
                  onClick={() => set({ customStatus: { ...draft.customStatus, emoji: em } })}>{em}</button>
              ))}
              {(draft.customStatus.text || draft.customStatus.emoji) && !locked("status") && (
                <button type="button" className="pf-chip-btn" onClick={() => set({ customStatus: { emoji: "", text: "" } })}>Clear</button>
              )}
            </div>
          </div>
        </section>

        <section>
          <h4>Profile picture</h4>
          <div className="pf-chips" style={{ marginBottom: 8 }}>
            <button type="button" disabled={locked("avatar")} className={"pf-chip-btn" + (draft.avatarMode === "roblox" ? " active" : "")} onClick={() => set({ avatarMode: "roblox" })}>Roblox avatar</button>
            <button type="button" disabled={locked("avatar") || !draft.avatarUrl} className={"pf-chip-btn" + (draft.avatarMode === "custom" ? " active" : "")} onClick={() => set({ avatarMode: "custom" })}>Custom image</button>
          </div>
          <div className="pf-media-row">
            <input ref={avatarInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => upload("avatar", e.target.files?.[0])} />
            <button type="button" className="btn btn-ghost btn-sm" disabled={locked("avatar") || uploading === "avatar"} onClick={() => avatarInput.current?.click()}>
              {uploading === "avatar" ? "Uploading…" : draft.avatarUrl ? "Replace image" : "Upload image"}
            </button>
            {draft.avatarUrl && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={locked("avatar")} onClick={() => set({ avatarUrl: "", avatarMode: "roblox" })}>Remove</button>
            )}
            <span className="pf-upload-note">PNG, JPG, WEBP or GIF · up to {Math.round(LIMITS.avatarBytes / 1024 / 1024)} MB · square works best.</span>
          </div>
        </section>

        <section>
          <h4>Banner & colors</h4>
          <div className="pf-media-row" style={{ marginBottom: 12 }}>
            <input ref={bannerInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => upload("banner", e.target.files?.[0])} />
            <button type="button" className="btn btn-ghost btn-sm" disabled={locked("banner") || uploading === "banner"} onClick={() => bannerInput.current?.click()}>
              {uploading === "banner" ? "Uploading…" : draft.bannerUrl ? "Replace banner" : "Upload banner"}
            </button>
            {draft.bannerUrl && (
              <button type="button" className="btn btn-ghost btn-sm" disabled={locked("banner")} onClick={() => set({ bannerUrl: "" })}>Remove</button>
            )}
            <span className="pf-upload-note">Wide images look best (about 3:1) · up to {Math.round(LIMITS.bannerBytes / 1024 / 1024)} MB.</span>
          </div>

          <div className="pf-field">
            <label className="pf-lab">Banner color <span className="pf-count">shown when there's no banner image</span></label>
            <div className="pf-swatches">
              {BANNER_SWATCHES.map((c) => (
                <button key={c} type="button" aria-label={"Banner color " + c} disabled={locked("banner")}
                  className={"pf-swatch" + (draft.bannerColor.toLowerCase() === c.toLowerCase() ? " active" : "")} style={{ background: c }} onClick={() => set({ bannerColor: c })} />
              ))}
              <input type="color" className="pf-color-input" aria-label="Custom banner color" disabled={locked("banner")} value={draft.bannerColor} onChange={(e) => set({ bannerColor: e.target.value })} />
            </div>
          </div>

          <div className="pf-field">
            <label className="pf-lab">Accent color <span className="pf-count">avatar ring, roles and links</span></label>
            <div className="pf-swatches">
              {ACCENT_SWATCHES.map((c) => (
                <button key={c} type="button" aria-label={"Accent color " + c}
                  className={"pf-swatch" + (draft.accentColor.toLowerCase() === c.toLowerCase() ? " active" : "")} style={{ background: c }} onClick={() => set({ accentColor: c })} />
              ))}
              <input type="color" className="pf-color-input" aria-label="Custom accent color" value={draft.accentColor} onChange={(e) => set({ accentColor: e.target.value })} />
            </div>
          </div>
        </section>

        <section>
          <h4>Links</h4>
          {[0, 1, 2].map((i) => {
            const l = draft.links[i] || { label: "", url: "" };
            const update = (patch) => {
              const next = [...draft.links];
              while (next.length <= i) next.push({ label: "", url: "" });
              next[i] = { ...l, ...patch };
              set({ links: next });
            };
            return (
              <div className="pf-link-row" key={i}>
                <input type="text" maxLength={LIMITS.linkLabel} placeholder="Label" disabled={locked("links")} value={l.label} onChange={(e) => update({ label: e.target.value })} />
                <input type="url" maxLength={LIMITS.linkUrl} placeholder="https://…" disabled={locked("links")} value={l.url} onChange={(e) => update({ url: e.target.value })} />
              </div>
            );
          })}
        </section>

        <section>
          <h4>Badges</h4>
          {(authUser.badges || []).length === 0 ? (
            <p className="pf-upload-note">You don't have any badges yet. Staff award them for hosting, events and more.</p>
          ) : (
            <>
              <label className="pf-badge-toggle">
                <span>Show badges on my profile</span>
                <input type="checkbox" className="switch" checked={draft.show.badges} onChange={(e) => setShow("badges", e.target.checked)} />
              </label>
              {authUser.badges.map((b) => (
                <label className="pf-badge-toggle" key={b.id}>
                  <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <BadgeChip badge={b} />
                    <span className="pf-upload-note">{b.description}</span>
                  </span>
                  <input type="checkbox" className="switch" disabled={!draft.show.badges} checked={!hiddenBadges.has(b.id)}
                    onChange={(e) => set({ hiddenBadges: e.target.checked ? draft.hiddenBadges.filter((x) => x !== b.id) : [...draft.hiddenBadges, b.id] })} />
                </label>
              ))}
            </>
          )}
        </section>

        <section>
          <h4>Privacy</h4>
          <div className="pf-field">
            <label className="pf-lab" htmlFor="pf-vis">Who can open my profile</label>
            <select id="pf-vis" value={draft.visibility} onChange={(e) => set({ visibility: e.target.value })}>
              {VISIBILITY.map((v) => <option key={v.id} value={v.id}>{v.label} — {v.hint}</option>)}
            </select>
          </div>
          {[
            ["presence", "Show my online status"],
            ["groupRole", "Show my group role"],
            ["robloxId", "Show my Roblox ID"],
            ["memberSince", "Show when I joined the Gateway"],
          ].map(([key, label]) => (
            <label className="pf-badge-toggle" key={key}>
              <span>{label}</span>
              <input type="checkbox" className="switch" checked={draft.show[key]} onChange={(e) => setShow(key, e.target.checked)} />
            </label>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={resetEverything}>Reset profile to defaults</button>
        </section>

        <div className="pf-save-bar">
          <span className={"grow" + (message.type === "error" ? " pf-err" : "")} role="status">
            {message.text || (dirty ? "You have unsaved changes." : "Everything is saved.")}
          </span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!dirty || busy} onClick={discard}>Discard changes</button>
          {onClose && <button type="button" className="btn btn-ghost btn-sm" onClick={() => (!dirty || confirm("Close without saving your changes?")) && onClose()}>Close</button>}
          <button type="button" className="btn btn-amber btn-sm" disabled={!dirty || busy || !!uploading} onClick={save}>{busy ? "Saving…" : "Save profile"}</button>
        </div>
      </div>

      <aside className="pf-editor-preview">
        <p className="pf-preview-label">Preview — this is how others see you</p>
        <ProfileCard card={previewCard} />
      </aside>
    </div>
  );
}
