"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_SETTINGS } from "@/lib/userSettings";
import { ProfileEditor } from "@/components/profile/ProfileEditor";

const TABS = [
  { id: "profile", label: "Profile" },
  { id: "appearance", label: "Appearance" },
  { id: "schedule", label: "Schedule" },
  { id: "notifications", label: "Notifications" },
  { id: "gateway", label: "Gateway" },
];

const THEMES = [
  { id: "default", label: "Classic", sub: "Navy & amber" },
  { id: "light", label: "White", sub: "Black on white" },
  { id: "dark", label: "Black", sub: "White on black" },
];

const NOTIFY_ROWS = [
  { key: "sessionStart", label: "Session starts", hint: "A session you signed up for is starting." },
  { key: "sessionEnd", label: "Session ends", hint: "A session you joined has finished." },
  { key: "sessionChanges", label: "Cancellations & changes", hint: "Cancelled, delayed or rescheduled sessions." },
  { key: "rsvpConfirmation", label: "Sign-up confirmations", hint: "A DM when you sign up for a session." },
  { key: "applicationUpdates", label: "Application decisions", hint: "Accepted or rejected applications." },
  { key: "loaUpdates", label: "LOA decisions", hint: "Approved or rejected leave requests." },
  { key: "profileUpdates", label: "Badges & profile moderation", hint: "You received a badge, or staff changed or restricted your profile." },
];

function Switch({ checked, onChange, label, hint }) {
  return (
    <label className="setting-row">
      <span className="setting-text">
        <span className="setting-label">{label}</span>
        {hint && <span className="setting-hint">{hint}</span>}
      </span>
      <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

function Segmented({ value, options, onChange }) {
  return (
    <div className="segmented" role="group">
      {options.map((o) => (
        <button key={o.id} type="button" className={value === o.id ? "active" : ""} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export default function SettingsModal({ settings, updateSettings, saveState, onClose, authUser, initialTab = "profile", onProfileSaved }) {
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const timezones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return ["UTC", "Europe/London", "Europe/Madrid", "Europe/Istanbul", "America/New_York", "America/Los_Angeles", "Asia/Tokyo"];
    }
  }, []);
  const browserTz = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

  const setNotify = (key, value) => updateSettings({ notify: { [key]: value } });

  return (
    <div className="settings-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"settings-modal" + (tab === "profile" ? " pf-wide" : "")} role="dialog" aria-modal="true" aria-label="Settings">
        <div className="settings-head">
          <div>
            <h3>Settings</h3>
            <span className="settings-sub">@{authUser.username} · saved to your account</span>
          </div>
          <div className="settings-head-right">
            <span className="settings-status">
              {saveState === "saving" ? "Saving..." : saveState === "saved" ? "Saved" : saveState === "error" ? "Couldn't save" : ""}
            </span>
            <button className="settings-close" onClick={onClose} aria-label="Close settings">×</button>
          </div>
        </div>

        <div className="settings-tabs">
          {TABS.map((t) => (
            <button key={t.id} className={"settings-tab" + (tab === t.id ? " active" : "")} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="settings-body">
          {tab === "profile" && <ProfileEditor authUser={authUser} onSaved={onProfileSaved} onClose={onClose} />}

          {tab === "appearance" && (
            <>
              <h4>Theme</h4>
              <div className="theme-grid">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={"theme-card theme-" + t.id + (settings.theme === t.id ? " active" : "")}
                    onClick={() => updateSettings({ theme: t.id })}
                  >
                    <span className="theme-preview"><i></i><i></i><i></i></span>
                    <span className="theme-name">{t.label}</span>
                    <span className="theme-sub">{t.sub}</span>
                  </button>
                ))}
              </div>

              <h4>Density</h4>
              <Segmented
                value={settings.density}
                onChange={(v) => updateSettings({ density: v })}
                options={[{ id: "comfortable", label: "Comfortable" }, { id: "compact", label: "Compact" }]}
              />

              <Switch
                label="Reduce motion"
                hint="Turns off hover animations and transitions."
                checked={settings.reduceMotion}
                onChange={(v) => updateSettings({ reduceMotion: v })}
              />
            </>
          )}

          {tab === "schedule" && (
            <>
              <h4>Time format</h4>
              <Segmented
                value={settings.timeFormat}
                onChange={(v) => updateSettings({ timeFormat: v })}
                options={[{ id: "auto", label: "Auto" }, { id: "12h", label: "12-hour" }, { id: "24h", label: "24-hour" }]}
              />

              <h4>Time zone</h4>
              <select value={settings.timezone} onChange={(e) => updateSettings({ timezone: e.target.value })}>
                <option value="auto">Automatic ({browserTz})</option>
                {timezones.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>

              <Switch
                label="Hide finished sessions"
                hint={'Removes the "Recently finished" list from the schedule board.'}
                checked={settings.hidePastSessions}
                onChange={(v) => updateSettings({ hidePastSessions: v })}
              />
            </>
          )}

          {tab === "notifications" && (
            <>
              <p className="auth-hint">
                {authUser.discordUserId
                  ? "Choose which Discord DMs you want to receive."
                  : "Link your Discord User ID in your account panel first — these toggles only apply to Discord DMs."}
              </p>
              {NOTIFY_ROWS.map((r) => (
                <Switch key={r.key} label={r.label} hint={r.hint} checked={settings.notify[r.key]} onChange={(v) => setNotify(r.key, v)} />
              ))}
            </>
          )}

          {tab === "gateway" && (
            <>
              <h4>Start page after signing in</h4>
              <Segmented
                value={settings.startPage}
                onChange={(v) => updateSettings({ startPage: v })}
                options={[{ id: "/", label: "Home" }, { id: "/careers", label: "Careers" }, { id: "/schedule", label: "Schedule" }]}
              />
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 22 }}
                onClick={() => updateSettings(DEFAULT_SETTINGS)}
              >
                Reset all settings to default
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
