"use client";

import { useEffect, useState } from "react";
import { toLocalDatetimeInput, useCountdown } from "@/components/shared";

export function MaintenanceTab() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ scheduledStart: "", scheduledEnd: "", message: "" });
  const countdown = useCountdown(settings?.scheduled_end);

  useEffect(() => { load(); }, []);

  async function load() {
    const res = await fetch("/api/staff/maintenance");
    const data = await res.json();
    setSettings(data.settings);
    setForm({
      scheduledStart: toLocalDatetimeInput(data.settings?.scheduled_start),
      scheduledEnd: toLocalDatetimeInput(data.settings?.scheduled_end),
      message: data.settings?.message || "",
    });
  }

  async function save(partial) {
    setSaving(true);
    try {
      const res = await fetch("/api/staff/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || "Couldn't save."); return; }
      setSettings(data.settings);
      setForm({
        scheduledStart: toLocalDatetimeInput(data.settings?.scheduled_start),
        scheduledEnd: toLocalDatetimeInput(data.settings?.scheduled_end),
        message: data.settings?.message || "",
      });
    } finally {
      setSaving(false);
    }
  }

  function saveSchedule() {
    // datetime-local values (e.g. "2026-08-01T15:00") have no timezone info,
    // so `new Date(...)` correctly interprets them as the browser's local
    // time before converting to the UTC instant that actually gets stored.
    save({
      scheduledStart: form.scheduledStart ? new Date(form.scheduledStart).toISOString() : null,
      scheduledEnd: form.scheduledEnd ? new Date(form.scheduledEnd).toISOString() : null,
      message: form.message,
    });
  }

  if (!settings) return <p className="auth-hint">Loading...</p>;

  const isActive = settings.enabled || (settings.scheduled_start && new Date(settings.scheduled_start) <= new Date());

  return (
    <div className="posting-form">
      <div className={"eligibility " + (isActive ? "pending" : "ok")} style={{ marginBottom: 18 }}>
        {isActive ? "⚠ Maintenance is currently ON — the site is showing the overlay to visitors." : "✓ Site is live — maintenance is off."}
      </div>

      {settings.scheduled_end && (
        <p className="auth-hint">Countdown to auto-off shown to visitors right now: <b className="mono">{countdown}</b></p>
      )}

      <div className="field-sm" style={{ marginBottom: 18 }}>
        <label>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => save({ enabled: e.target.checked })}
            disabled={saving}
            style={{ marginRight: 8 }}
          />
          Turn maintenance ON right now
        </label>
      </div>

      <div className="posting-grid">
        <div className="field-sm">
          <label>Schedule start (optional)</label>
          <input
            type="datetime-local"
            value={form.scheduledStart}
            onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })}
          />
        </div>
        <div className="field-sm">
          <label>Schedule auto-off (optional)</label>
          <input
            type="datetime-local"
            value={form.scheduledEnd}
            onChange={(e) => setForm({ ...form, scheduledEnd: e.target.value })}
          />
        </div>
      </div>

      <div className="field-sm">
        <label>Message shown to visitors</label>
        <textarea
          value={form.message}
          rows={3}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
        />
      </div>

      <button className="btn btn-primary btn-sm" onClick={saveSchedule} disabled={saving}>
        {saving ? "Saving..." : "Save schedule & message"}
      </button>

      <p className="auth-hint" style={{ marginTop: 12 }}>
        Times above are shown and entered in <b>your browser's local time</b> — they're converted automatically
        under the hood. Staff members are never blocked by the overlay, so you can always get back in to turn
        this off.
      </p>
    </div>
  );
}
