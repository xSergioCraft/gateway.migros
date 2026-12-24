"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LoadingPreview, FullscreenPreview } from "@/components/loading/LoadingPreview";
import {
  BACKGROUND_TYPES,
  DEFAULT_CONFIG,
  FREQUENCIES,
  LIMITS,
  LOGO_ANIMATIONS,
  MESSAGE_KINDS,
  TRANSITIONS,
  UPLOAD_TYPES,
  newId,
  normalizeConfig,
} from "@/lib/loadingScreen";

const PRESETS = [
  { name: "Migros orange", theme: DEFAULT_CONFIG.theme },
  { name: "Midnight blue", theme: { accent: "#5aa9ff", accentInk: "#06101f", background: "#0a1220", surface: "#111c30", text: "#eaf2ff", muted: "#93a6c4" } },
  { name: "Fresh green", theme: { accent: "#3ddc84", accentInk: "#04150b", background: "#07130c", surface: "#0e2016", text: "#e9fff1", muted: "#8fb8a0" } },
  { name: "Berry", theme: { accent: "#ff5d8f", accentInk: "#20040e", background: "#14060d", surface: "#220b17", text: "#ffeef4", muted: "#c79aab" } },
  { name: "Clean light", theme: { accent: "#e8710a", accentInk: "#ffffff", background: "#fbf6ef", surface: "#ffffff", text: "#2a1a0c", muted: "#7a6857" } },
];

const COLOR_FIELDS = [
  ["accent", "Accent (logo, bar, chips)"],
  ["accentInk", "Logo letter / on-accent"],
  ["background", "Background"],
  ["surface", "Cards"],
  ["text", "Text"],
  ["muted", "Secondary text"],
];

const ACCEPT = {
  image: "image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml",
  video: "video/mp4,video/webm",
};

const SERVER_PROXY_MAX = 4 * 1024 * 1024; // what a serverless request body can safely carry

/* ---------- uploads ---------- */

function putWithProgress(url, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Storage answered ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("Network error while uploading"));
    // Same body the Supabase SDK sends for a signed upload.
    const body = new FormData();
    body.append("cacheControl", "31536000");
    body.append("", file);
    xhr.send(body);
  });
}

async function uploadFile(file, onProgress) {
  const type = (file.type || "").toLowerCase();
  if (!UPLOAD_TYPES[type]) throw new Error("Use PNG, JPG, WEBP, GIF, AVIF, SVG, MP4 or WEBM files.");
  const limit = type.startsWith("video/") ? LIMITS.videoBytes : LIMITS.imageBytes;
  if (file.size > limit) throw new Error(`That file is over ${Math.round(limit / 1024 / 1024)} MB.`);

  const res = await fetch("/api/staff/loading-screen/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: type, size: file.size }),
  });
  const signed = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(signed.error || "Couldn't start the upload.");

  try {
    await putWithProgress(signed.signedUrl, file, onProgress);
    return signed.publicUrl;
  } catch (err) {
    // Direct upload blocked (network, CORS...). Small files can still go through our server.
    if (file.size > SERVER_PROXY_MAX) throw new Error(err.message + ". Try a smaller file or paste a link instead.");
    const fd = new FormData();
    fd.append("file", file);
    const r2 = await fetch("/api/staff/loading-screen/upload", { method: "POST", body: fd });
    const j2 = await r2.json().catch(() => ({}));
    if (!r2.ok) throw new Error(j2.error || err.message);
    return j2.publicUrl;
  }
}

/* ---------- small controls ---------- */

function Check({ checked, onChange, children }) {
  return (
    <label className="lse-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

function Text({ label, value, onChange, max, hint, placeholder, area, rows = 3 }) {
  return (
    <div className="field-sm">
      <label>{label}</label>
      {area ? (
        <textarea value={value} rows={rows} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input type="text" value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      )}
      {max && area && <div className="lse-count">{value.length}/{max}</div>}
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function Select({ label, value, onChange, options, hint }) {
  return (
    <div className="field-sm">
      <label>{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function Range({ label, value, onChange, min, max, step = 1, unit = "", hint, format }) {
  return (
    <div className="field-sm">
      <label>{label}</label>
      <div className="lse-range">
        <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
        <output>{format ? format(value) : value}{unit}</output>
      </div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function ColorField({ label, value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <div className="lse-color">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} />
      <span>{label}</span>
      <input
        className="lse-hex"
        type="text"
        value={text}
        maxLength={7}
        spellCheck={false}
        aria-label={label + " (hex)"}
        onChange={(e) => {
          setText(e.target.value);
          if (/^#[0-9a-f]{6}$/i.test(e.target.value)) onChange(e.target.value.toLowerCase());
        }}
        onBlur={() => setText(value)}
      />
    </div>
  );
}

// Image / video picker: upload a file, or paste a link. Either way the value is just a URL.
function MediaField({ label, value, onChange, kind = "image", hint, contain = false, compact = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [pct, setPct] = useState(0);
  const [error, setError] = useState("");

  async function pick(e) {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setPct(0);
    setError("");
    try {
      onChange(await uploadFile(file, setPct));
    } catch (err) {
      setError(err.message || "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="field-sm">
      <label>{label}</label>
      <div className="lse-media">
        <div className={"lse-thumb" + (contain ? " is-contain" : "")}>
          {value ? (
            kind === "video" ? (
              <video src={value} muted loop playsInline autoPlay />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={value} alt="" />
            )
          ) : (
            <span>{compact ? "None" : kind === "video" ? "No video" : "No image"}</span>
          )}
        </div>
        <div className="lse-media-main">
          <input
            type="text"
            value={value}
            placeholder={kind === "video" ? "https://… .mp4 / .webm" : "https://… or upload"}
            onChange={(e) => onChange(e.target.value.trim())}
            spellCheck={false}
          />
          <div className="lse-media-actions">
            <input ref={inputRef} type="file" accept={ACCEPT[kind]} onChange={pick} />
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => inputRef.current && inputRef.current.click()}>
              {busy ? `Uploading ${pct}%` : "⬆ Upload " + kind}
            </button>
            {value && !busy && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange("")}>Remove</button>
            )}
          </div>
          {busy && <div className="lse-upbar"><i style={{ width: pct + "%" }} /></div>}
          {error && <div className="lse-err">{error}</div>}
        </div>
      </div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function ListHead({ title, index, count, onMove, onRemove }) {
  return (
    <div className="lse-item-head">
      <b>{title}</b>
      <button type="button" className="lse-iconbtn" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>↑</button>
      <button type="button" className="lse-iconbtn" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}>↓</button>
      <button type="button" className="lse-iconbtn danger" aria-label="Delete" onClick={onRemove}>✕</button>
    </div>
  );
}

/* ---------- sections ---------- */

function GeneralSection({ cfg, set }) {
  return (
    <>
      <div className="lse-panel">
        <h3>When it shows</h3>
        <p className="lse-lead">Visitors can always press <b>Skip</b> (or Esc) if you leave that on. The loading screen never waits longer than the maximum time.</p>
        <Check checked={cfg.enabled} onChange={(v) => set((c) => { c.enabled = v; })}>
          <b>Loading screen enabled</b> — turn it off to go straight to the site
        </Check>
        <Check checked={cfg.winterTheme} onChange={(v) => set((c) => { c.winterTheme = v; })}>
          <b>Winter theme for everyone</b> — add falling snow and frosty lighting across the website
        </Check>
        <Select label="How often" value={cfg.frequency} options={FREQUENCIES} onChange={(v) => set((c) => { c.frequency = v; })}
          hint={'Tip: add ?loadingscreen=1 to any page address to force it, whatever this is set to.'} />
        <div className="lse-row">
          <Range label="Shows for at least" value={cfg.minSeconds} min={1} max={15} step={0.5} unit=" s"
            onChange={(v) => set((c) => { c.minSeconds = v; })} hint="So the notes can be read and the logo animation plays out." />
          <Range label="Never longer than" value={cfg.maxSeconds} min={3} max={30} step={1} unit=" s"
            onChange={(v) => set((c) => { c.maxSeconds = v; })} hint="Safety limit if something loads slowly." />
        </div>
        <Check checked={cfg.allowSkip} onChange={(v) => set((c) => { c.allowSkip = v; })}>Show a “Skip” button</Check>
        <Check checked={cfg.showProgress} onChange={(v) => set((c) => { c.showProgress = v; })}>Show the progress bar and status text</Check>
      </div>

      <div className="lse-panel">
        <h3>Exit transition</h3>
        <p className="lse-lead">What happens when loading finishes. Visitors who use “reduce motion” always get the simple fade.</p>
        <Select label="Style" value={cfg.transition} options={TRANSITIONS} onChange={(v) => set((c) => { c.transition = v; })} />
      </div>
    </>
  );
}

function BrandSection({ cfg, set }) {
  return (
    <>
      <div className="lse-panel">
        <h3>Name & tagline</h3>
        <div className="lse-row">
          <Text label="Brand name" value={cfg.brand.name} max={60} onChange={(v) => set((c) => { c.brand.name = v; })} />
          <Text label="Tagline" value={cfg.brand.tagline} max={80} onChange={(v) => set((c) => { c.brand.tagline = v; })} />
        </div>
        <Text label="Footer line" value={cfg.footerText} max={120} onChange={(v) => set((c) => { c.footerText = v; })} hint="Small text at the very bottom. Leave empty to hide it." />
      </div>
      <div className="lse-panel">
        <h3>Logo</h3>
        <p className="lse-lead">By default the animated Migros mark is shown. Upload your own to replace it (PNG, SVG, WEBP or GIF — a transparent background looks best).</p>
        <MediaField label="Custom logo" kind="image" contain value={cfg.brand.logoUrl} onChange={(v) => set((c) => { c.brand.logoUrl = v; })} hint="Remove it to go back to the animated Migros mark." />
        <Select label="Logo animation" value={cfg.brand.logoAnimation} options={LOGO_ANIMATIONS} onChange={(v) => set((c) => { c.brand.logoAnimation = v; })} />
      </div>
    </>
  );
}

function LookSection({ cfg, set }) {
  const bg = cfg.background;
  return (
    <>
      <div className="lse-panel">
        <h3>Colors</h3>
        <div className="lse-presets">
          {PRESETS.map((p) => (
            <button key={p.name} type="button" className="lse-preset" onClick={() => set((c) => { c.theme = { ...p.theme }; })}>
              <i style={{ background: `linear-gradient(135deg, ${p.theme.accent} 50%, ${p.theme.background} 50%)` }} />
              {p.name}
            </button>
          ))}
        </div>
        <div className="lse-colors">
          {COLOR_FIELDS.map(([key, label]) => (
            <ColorField key={key} label={label} value={cfg.theme[key]} onChange={(v) => set((c) => { c.theme[key] = v; })} />
          ))}
        </div>
      </div>

      <div className="lse-panel">
        <h3>Background</h3>
        <Select label="Type" value={bg.type} options={BACKGROUND_TYPES} onChange={(v) => set((c) => { c.background.type = v; })}
          hint={bg.type === "default" ? "Soft orange glow with floating groceries, using your colors." : bg.type === "color" ? "A plain background color (set it under Colors)." : undefined} />
        {bg.type === "image" && (
          <MediaField label="Background image" kind="image" value={bg.imageUrl} onChange={(v) => set((c) => { c.background.imageUrl = v; })} hint="Wide images (1920×1080 or larger) look best." />
        )}
        {bg.type === "video" && (
          <MediaField label="Background video" kind="video" value={bg.videoUrl} onChange={(v) => set((c) => { c.background.videoUrl = v; })}
            hint="MP4 or WEBM up to 50 MB, plays muted on a loop. Keep it short and light so it starts fast. Visitors with “reduce motion” see the animated default instead." />
        )}
        {(bg.type === "image" || bg.type === "video") && (
          <div className="lse-row">
            <Range label="Darken" value={bg.overlay} min={0} max={0.9} step={0.05} format={(v) => Math.round(v * 100)} unit="%"
              onChange={(v) => set((c) => { c.background.overlay = v; })} hint="Keeps the text readable on bright media." />
            <Range label="Blur" value={bg.blur} min={0} max={24} step={1} unit=" px"
              onChange={(v) => set((c) => { c.background.blur = v; })} />
          </div>
        )}
      </div>
    </>
  );
}

function NotesSection({ cfg, set }) {
  const msgs = cfg.messages;
  const move = (i, d) => set((c) => { const [m] = c.messages.splice(i, 1); c.messages.splice(i + d, 0, m); });
  return (
    <>
      <div className="lse-panel">
        <h3>Rotation</h3>
        <div className="lse-row">
          <Range label="Change note every" value={cfg.rotateSeconds} min={2} max={15} step={0.5} unit=" s" onChange={(v) => set((c) => { c.rotateSeconds = v; })} />
        </div>
        <Check checked={cfg.shuffle} onChange={(v) => set((c) => { c.shuffle = v; })}>Shuffle the order every time</Check>
      </div>

      <div className="lse-panel">
        <h3>Update notes & tips ({msgs.length}/{LIMITS.messages})</h3>
        <p className="lse-lead">These rotate on the loading screen, like Discord’s tips. Use “What’s new” for updates and “Pro tip” / “Did you know” for advice.</p>
        {msgs.map((m, i) => (
          <div className="lse-item" key={m.id}>
            <ListHead title={`NOTE ${i + 1}`} index={i} count={msgs.length} onMove={(d) => move(i, d)} onRemove={() => set((c) => { c.messages.splice(i, 1); })} />
            <div className="lse-row">
              <Select label="Type" value={m.kind} options={MESSAGE_KINDS} onChange={(v) => set((c) => { c.messages[i].kind = v; })} />
              <Text label="Custom label (optional)" value={m.label} max={24} placeholder="e.g. Patch 2.4" onChange={(v) => set((c) => { c.messages[i].label = v; })} />
            </div>
            <Text label="Title" value={m.title} max={80} onChange={(v) => set((c) => { c.messages[i].title = v; })} />
            <Text label="Text" area rows={3} value={m.text} max={280} onChange={(v) => set((c) => { c.messages[i].text = v; })} />
            <MediaField compact label="Small image (optional)" kind="image" value={m.imageUrl} onChange={(v) => set((c) => { c.messages[i].imageUrl = v; })} />
          </div>
        ))}
        {msgs.length === 0 && <p className="auth-hint">No notes yet — the card is hidden until you add one.</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn btn-amber btn-sm" disabled={msgs.length >= LIMITS.messages}
            onClick={() => set((c) => { c.messages.push({ id: newId("m"), kind: "update", label: "", title: "", text: "", imageUrl: "" }); })}>
            + Add note
          </button>
          <button type="button" className="btn btn-ghost btn-sm"
            onClick={() => { if (confirm("Replace all notes with the default Migros ones?")) set((c) => { c.messages = structuredClone(DEFAULT_CONFIG.messages); }); }}>
            Restore default notes
          </button>
        </div>
      </div>
    </>
  );
}

function OwnersSection({ cfg, set }) {
  const people = cfg.owners.people;
  const move = (i, d) => set((c) => { const [p] = c.owners.people.splice(i, 1); c.owners.people.splice(i + d, 0, p); });
  return (
    <>
      <div className="lse-panel">
        <h3>Owners & team ({people.length}/{LIMITS.owners})</h3>
        <p className="lse-lead">Shown as a small strip with avatars at the bottom of the loading screen.</p>
        <Check checked={cfg.owners.show} onChange={(v) => set((c) => { c.owners.show = v; })}>Show the owners strip</Check>
        <Text label="Heading" value={cfg.owners.title} max={30} onChange={(v) => set((c) => { c.owners.title = v; })} placeholder="Led by" />
        {people.map((p, i) => (
          <div className="lse-item" key={p.id}>
            <ListHead title={`PERSON ${i + 1}`} index={i} count={people.length} onMove={(d) => move(i, d)} onRemove={() => set((c) => { c.owners.people.splice(i, 1); })} />
            <div className="lse-row">
              <Text label="Name" value={p.name} max={40} onChange={(v) => set((c) => { c.owners.people[i].name = v; })} />
              <Text label="Role" value={p.role} max={40} placeholder="Founder, Owner…" onChange={(v) => set((c) => { c.owners.people[i].role = v; })} />
            </div>
            <MediaField compact label="Avatar (optional)" kind="image" value={p.avatarUrl} onChange={(v) => set((c) => { c.owners.people[i].avatarUrl = v; })}
              hint="Without one, their initial is shown." />
          </div>
        ))}
        <button type="button" className="btn btn-amber btn-sm" disabled={people.length >= LIMITS.owners}
          onClick={() => set((c) => { c.owners.people.push({ id: newId("o"), name: "", role: "", avatarUrl: "" }); })}>
          + Add person
        </button>
        <p className="auth-hint" style={{ marginTop: 10 }}>People without a name are ignored.</p>
      </div>

      <div className="lse-panel">
        <h3>Status text</h3>
        <p className="lse-lead">Shown under the progress bar, one after another as it fills.</p>
        <Text label="Status lines (one per line)" area rows={4} value={cfg.statusLines.join("\n")}
          onChange={(v) => set((c) => { c.statusLines = v.split("\n").slice(0, LIMITS.statusLines); })} />
        <Text label="When it’s done" value={cfg.readyLine} max={40} onChange={(v) => set((c) => { c.readyLine = v; })} />
      </div>
    </>
  );
}

/* ---------- the tab ---------- */

export function LoadingScreenTab() {
  const [cfg, setCfg] = useState(null);
  const [saved, setSaved] = useState("");
  const [canFull, setCanFull] = useState(false);
  const [section, setSection] = useState(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState({ kind: "", text: "" });
  const [full, setFull] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/staff/loading-screen");
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Couldn't load the loading screen settings.");
        setCfg(data.config);
        setSaved(JSON.stringify(data.config));
        setCanFull(!!data.canFull);
        setSection(data.canFull ? "general" : "notes");
      } catch (e) {
        setLoadError(e.message);
      }
    })();
  }, []);

  const dirty = cfg ? JSON.stringify(cfg) !== saved : false;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // `set` takes a function that edits a copy of the draft.
  const set = useCallback((fn) => {
    setCfg((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    setStatus({ kind: "", text: "" });
  }, []);

  // What the preview shows: always a complete, safe config, same rules as the server.
  const previewCfg = useMemo(() => (cfg ? normalizeConfig(cfg) : null), [cfg]);

  async function save() {
    setSaving(true);
    setStatus({ kind: "", text: "" });
    try {
      const res = await fetch("/api/staff/loading-screen", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: cfg }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't save.");
      setCfg(data.config);
      setSaved(JSON.stringify(data.config));
      setStatus({ kind: "ok", text: "Saved — visitors will see it within a minute." });
    } catch (e) {
      setStatus({ kind: "err", text: e.message });
    } finally {
      setSaving(false);
    }
  }

  function discard() {
    setCfg(JSON.parse(saved));
    setStatus({ kind: "", text: "" });
  }

  function resetAll() {
    if (!confirm("Reset EVERYTHING on the loading screen to the Migros defaults? (Nothing changes for visitors until you press Save.)")) return;
    setCfg(structuredClone(DEFAULT_CONFIG));
  }

  if (loadError) return <p className="auth-error">{loadError}</p>;
  if (!cfg) return <p className="auth-hint">Loading...</p>;

  const SECTIONS = [
    { key: "general", label: "General", full: true },
    { key: "brand", label: "Logo & name", full: true },
    { key: "look", label: "Colors & background", full: true },
    { key: "notes", label: "Notes & tips" },
    { key: "owners", label: "Owners & status" },
  ].filter((s) => canFull || !s.full);

  return (
    <div>
      {!canFull && (
        <div className="eligibility pending" style={{ marginBottom: 16 }}>
          You can edit the notes, tips, owners and status text. Colors, logo, background and timing need the “Full control” permission.
        </div>
      )}

      <div className="lse">
        <div>
          <div className="lse-sub" role="tablist">
            {SECTIONS.map((s) => (
              <button key={s.key} type="button" role="tab" aria-selected={section === s.key} className={section === s.key ? "active" : ""} onClick={() => setSection(s.key)}>
                {s.label}
              </button>
            ))}
          </div>

          {section === "general" && canFull && <GeneralSection cfg={cfg} set={set} />}
          {section === "brand" && canFull && <BrandSection cfg={cfg} set={set} />}
          {section === "look" && canFull && <LookSection cfg={cfg} set={set} />}
          {section === "notes" && <NotesSection cfg={cfg} set={set} />}
          {section === "owners" && <OwnersSection cfg={cfg} set={set} />}

          <div className="lse-savebar">
            <div className={"lse-state" + (dirty ? " dirty" : status.kind === "ok" ? " ok" : "")} role="status">
              {status.kind === "err" ? <span style={{ color: "var(--red)" }}>{status.text}</span> : dirty ? "You have unsaved changes" : status.text || "All changes saved"}
            </div>
            {canFull && <button type="button" className="btn btn-ghost btn-sm" onClick={resetAll} disabled={saving}>Reset to Migros defaults</button>}
            <button type="button" className="btn btn-ghost btn-sm" onClick={discard} disabled={!dirty || saving}>Discard</button>
            <button type="button" className="btn btn-amber btn-sm" onClick={save} disabled={!dirty || saving}>
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>

        <aside className="lse-side" aria-label="Live preview">
          <div>
            <h3 style={{ margin: "0 0 2px", fontSize: 15 }}>Live preview</h3>
            <p className="auth-hint" style={{ marginBottom: 0 }}>Updates as you type. Unsaved changes are only visible here.</p>
          </div>
          <LoadingPreview config={previewCfg} onFullscreen={() => setFull(true)} />
        </aside>
      </div>

      {full && <FullscreenPreview config={previewCfg} onClose={() => setFull(false)} />}
    </div>
  );
}
