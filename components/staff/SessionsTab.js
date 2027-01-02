"use client";

import { useEffect, useState } from "react";
import { HostRow, TYPE_COLOR, TYPE_LABEL } from "@/components/shared";
import { defaultSessionDuration, hasCustomSessionDuration } from "@/lib/sessionRules";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
// The sessions guides message on Discord.
const SESSION_GUIDES_URL = "https://discord.com/channels/1511074555966521424/1545038095756304454/1588600117907300563";

const HOUR_OPTIONS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, "0"));

function startOfWeek(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // shift back to Monday
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function SessionsTab({ permissions, myUsername }) {
  const [sessions, setSessions] = useState(null);
  const [showNewSession, setShowNewSession] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [showMineOnly, setShowMineOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [attendees, setAttendees] = useState(null);
  const [editing, setEditing] = useState(false);
  const [pendingSession, setPendingSession] = useState(null); // waiting for the guides confirmation

  useEffect(() => { load(); }, []);

  async function load() {
    const sRes = await fetch("/api/staff/sessions");
    const sData = await sRes.json();
    setSessions(sData.sessions || []);
  }

  async function createSession(payload) {
    const res = await fetch("/api/staff/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.code === "guides_required") { setPendingSession(payload); return; }
    if (!res.ok) { alert("Couldn't create session: " + (data.error || "unknown error")); return; }
    setPendingSession(null);
    setShowNewSession(false);
    await load();
  }

  async function act(id, action, extra) {
    const res = await fetch(`/api/staff/sessions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    if (!res.ok) { const d = await res.json(); alert("Couldn't update session: " + (d.error || "unknown error")); return; }
    await load();
  }

  async function remove(id) {
    if (!confirm("Delete this session permanently? This can't be undone.")) return;
    const res = await fetch(`/api/staff/sessions/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); alert("Couldn't delete: " + (d.error || "unknown error")); return; }
    setSelectedId(null);
    await load();
  }

  async function selectSession(id) {
    if (selectedId === id) { setSelectedId(null); setEditing(false); return; }
    setSelectedId(id);
    setEditing(false);
    setAttendees(null);
    const res = await fetch(`/api/staff/sessions/${id}`);
    const data = await res.json();
    setAttendees(data.attendees || []);
  }

  async function saveEdit(id, payload) {
    const res = await fetch(`/api/staff/sessions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { const d = await res.json(); alert("Couldn't save changes: " + (d.error || "unknown error")); return; }
    setEditing(false);
    await load();
  }

  if (sessions === null) return <p className="auth-hint">Loading...</p>;

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const dayKey = selectedDay.toDateString();
  let daySessions = sessions.filter((s) => new Date(s.startsAt).toDateString() === dayKey);
  if (showMineOnly) {
    daySessions = daySessions.filter((s) => s.hostUsername === myUsername || (s.coHosts || []).includes(myUsername));
  }
  const columns = Object.keys(TYPE_LABEL).filter((t) => daySessions.some((s) => s.type === t));
  const selected = sessions.find((s) => s.id === selectedId);

  return (
    <div>
      <div className="staff-actions" style={{ marginBottom: 16 }}>
        <span style={{ flex: 1 }} />
        <button className="btn btn-amber btn-sm" onClick={() => { setShowNewSession((v) => !v); setPendingSession(null); }}>
          {showNewSession ? "Cancel" : "+ New session"}
        </button>
      </div>

      {showNewSession && <NewSessionForm onCreate={createSession} permissions={permissions} />}

      {showNewSession && pendingSession && (
        <div className="session-detail" role="alertdialog" style={{ marginBottom: 16 }}>
          <h3 style={{ margin: "0 0 8px", fontSize: 15 }}>Before your first session</h3>
          <p style={{ fontSize: 13 }}>
            Please confirm that you have read and acknowledged the sessions guides. Your session is not scheduled until you do.
          </p>
          {SESSION_GUIDES_URL && (
            <p style={{ fontSize: 13 }}><a href={SESSION_GUIDES_URL} target="_blank" rel="noreferrer">Open the sessions guides</a></p>
          )}
          <div className="staff-actions">
            <button className="btn btn-primary btn-sm" onClick={() => createSession({ ...pendingSession, acknowledgeGuides: true })}>
              I have read and acknowledge them
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setPendingSession(null)}>Not yet</button>
          </div>
        </div>
      )}

        <div className="week-strip">
            {weekDays.map((d) => {
              const isSelected = d.toDateString() === selectedDay.toDateString();
              const isToday = d.toDateString() === new Date().toDateString();
              return (
                <button
                  key={d.toISOString()}
                  className={"week-day" + (isSelected ? " selected" : "") + (isToday ? " today" : "")}
                  onClick={() => setSelectedDay(d)}
                >
                  <span className="week-day-label">{WEEKDAY_LABELS[d.getDay()]}</span>
                  <span className="week-day-num">{d.getDate()}</span>
                </button>
              );
            })}
            <div style={{ display: "flex", gap: 6, marginLeft: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => { const w = new Date(weekStart); w.setDate(w.getDate() - 7); setWeekStart(w); }}>&larr;</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { setWeekStart(startOfWeek(new Date())); setSelectedDay(new Date()); }}>Today</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { const w = new Date(weekStart); w.setDate(w.getDate() + 7); setWeekStart(w); }}>&rarr;</button>
            </div>
          </div>

          <div className="session-legend">
            <label className="permission-checkbox" style={{ marginBottom: 0, marginRight: 14 }}>
              <input type="checkbox" checked={showMineOnly} onChange={(e) => setShowMineOnly(e.target.checked)} />
              Show my sessions only
            </label>
            {Object.entries(TYPE_LABEL).map(([key, label]) => (
              <span key={key} className="legend-chip">
                <span className="legend-dot" style={{ background: TYPE_COLOR[key] }}></span>{label}
              </span>
            ))}
          </div>

          {columns.length === 0 ? (
            <p className="auth-hint">No sessions on this day.</p>
          ) : (
            <div className="session-columns">
              {columns.map((type) => (
                <div className="session-column" key={type}>
                  <div className="session-column-head">
                    <span className="legend-dot" style={{ background: TYPE_COLOR[type] }}></span>
                    {TYPE_LABEL[type]}
                  </div>
                  {daySessions
                    .filter((s) => s.type === type)
                    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
                    .map((s) => (
                      <button
                        key={s.id}
                        className={"session-mini-card" + (selectedId === s.id ? " selected" : "")}
                        style={{ borderLeftColor: TYPE_COLOR[type] }}
                        onClick={() => selectSession(s.id)}
                      >
                        <div className="session-mini-time">
                          {new Date(s.startsAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                          {s.statusOverride && <span className="tag" style={{ marginLeft: 6 }}>forced: {s.statusOverride}</span>}
                        </div>
                        <div className="session-mini-title">{s.title}</div>
                        <div className="session-mini-foot">
                          {s.status === "cancelled" ? (
                            <span className="status-chip cancelled">cancelled</span>
                          ) : (
                            <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                              {s.rsvpCount} signed up
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}

          {selected && (
            <div className="session-detail">
              <div className="card-head">
                <h3 style={{ margin: 0, fontSize: 15 }}>{selected.title}</h3>
                <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedId(null); setEditing(false); }}>Close</button>
              </div>

              {editing && selected.canEdit ? (
                <EditSessionForm
                  session={selected}
                  permissions={permissions}
                  onSave={(payload) => saveEdit(selected.id, payload)}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <>
                  <HostRow hostUsername={selected.hostUsername} coHosts={selected.coHosts} />
                  <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 10px" }}>
                    {TYPE_LABEL[selected.type]} · {new Date(selected.startsAt).toLocaleString()} · {selected.durationMinutes}m
                  </p>
                  {selected.description && (
                    <p className="session-description" style={{ marginBottom: 14 }}>{selected.description}</p>
                  )}

                  {selected.canEdit ? (
                    <>
                      <div className="field-sm" style={{ maxWidth: 280 }}>
                        <label>Status</label>
                        <select
                          value={selected.statusOverride || "auto"}
                          onChange={(e) => act(selected.id, "set_status", { status: e.target.value === "auto" ? null : e.target.value })}
                        >
                          <option value="auto">Automatic (based on time)</option>
                          <option value="scheduled">Force: Scheduled</option>
                          <option value="in_progress">Force: In Progress</option>
                          <option value="delayed">Force: Delayed</option>
                          <option value="completed">Force: Completed</option>
                        </select>
                      </div>

                      <div className="staff-actions" style={{ marginTop: 12 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => setEditing(true)}>Edit session</button>
                        {selected.status !== "cancelled" ? (
                          <button className="btn btn-ghost btn-sm" onClick={() => act(selected.id, "cancel")}>Cancel session</button>
                        ) : (
                          <button className="btn btn-ghost btn-sm" onClick={() => act(selected.id, "reinstate")}>Reinstate</button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => remove(selected.id)}>Delete</button>
                      </div>
                    </>
                  ) : (
                    <p className="auth-hint" style={{ margin: "8px 0 0" }}>
                      View only. Only the host, a co-host, or someone with the "Edit all sessions" permission can edit this session.
                    </p>
                  )}
                </>
              )}

              <div className="answers-box" style={{ marginTop: 14 }}>
                <div className="answer-q">SIGNED UP ({attendees?.length ?? "..."})</div>
                {attendees === null ? (
                  <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Loading...</span>
                ) : attendees.length === 0 ? (
                  <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Nobody yet.</span>
                ) : (
                  attendees.map((a, i) => <span key={i} className="mono" style={{ marginRight: 10 }}>@{a}</span>)
                )}
              </div>
            </div>
          )}
    </div>
  );
}
function toLocalDateTimeParts(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    hour: pad(d.getHours()),
  };
}

function toIsoDateTime(date, hour) {
  return new Date(`${date}T${hour}:00`).toISOString();
}

function EditSessionForm({ session, permissions, onSave, onCancel }) {
  const canEditAll = permissions?.has("sessions.edit_all");
  const allowedTypes = SESSION_TYPES.filter(
    (t) => canEditAll || t.value === session.type || permissions?.has(t.permKey) || permissions?.has("sessions.host.all")
  );
  const startsAt = toLocalDateTimeParts(session.startsAt);

  const [form, setForm] = useState({
    type: session.type,
    title: session.title,
    description: session.description || "",
    hostUsername: session.hostUsername,
    coHostsText: (session.coHosts || []).join(", "),
    startsAtDate: startsAt.date,
    startsAtHour: startsAt.hour,
    durationMinutes: hasCustomSessionDuration(session.type)
      ? session.durationMinutes
      : defaultSessionDuration(session.type),
  });
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    await onSave({
      type: form.type,
      title: form.title,
      description: form.description,
      hostUsername: form.hostUsername,
      coHosts: form.coHostsText.split(",").map((c) => c.trim()).filter(Boolean),
      startsAt: toIsoDateTime(form.startsAtDate, form.startsAtHour),
      durationMinutes: hasCustomSessionDuration(form.type)
        ? Number(form.durationMinutes)
        : defaultSessionDuration(form.type),
    });
    setSaving(false);
  }

  return (
    <form className="posting-form" onSubmit={submit} style={{ marginTop: 6 }}>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, durationMinutes: defaultSessionDuration(e.target.value) })}>
            {allowedTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm" style={{ gridColumn: "1 / -1" }}>
          <label>Description (shown on the public board and in-game)</label>
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="field-sm"><label>Host (username)</label><input value={form.hostUsername} onChange={(e) => setForm({ ...form, hostUsername: e.target.value })} required /></div>
        <div className="field-sm"><label>Co-hosts (comma-separated)</label><input value={form.coHostsText} onChange={(e) => setForm({ ...form, coHostsText: e.target.value })} /></div>
        <div className="field-sm"><label>Date</label><input type="date" value={form.startsAtDate} onChange={(e) => setForm({ ...form, startsAtDate: e.target.value })} required /></div>
        <div className="field-sm"><label>Hour</label><select value={form.startsAtHour} onChange={(e) => setForm({ ...form, startsAtHour: e.target.value })}>{HOUR_OPTIONS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}</select></div>
        {hasCustomSessionDuration(form.type) ? (
          <div className="field-sm"><label>Duration (minutes)</label><input type="number" min="1" step="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} required /></div>
        ) : (
          <div className="field-sm"><label>Duration</label><div>{defaultSessionDuration(form.type)} minutes (fixed)</div></div>
        )}
      </div>
      <p className="auth-hint" style={{ marginTop: 0 }}>
        If you change the date/time, everyone who signed up will be notified that the session was rescheduled.
        If you remove yourself as host/co-host you will no longer be able to edit this session.
      </p>
      <div className="staff-actions">
        <button className="btn btn-primary btn-sm" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
const SESSION_TYPES = [
  { value: "training", label: "Training", permKey: "sessions.host.training" },
  { value: "shift", label: "Shift", permKey: "sessions.host.shift" },
  { value: "event", label: "Event", permKey: "sessions.host.event" },
  { value: "promotional_shift", label: "Promotional Shift", permKey: "sessions.host.promotional_shift" },
];

function useAllowedTypes(permissions) {
  return SESSION_TYPES.filter((t) => permissions?.has(t.permKey) || permissions?.has("sessions.host.all"));
}

function NewSessionForm({ onCreate, permissions }) {
  const allowedTypes = useAllowedTypes(permissions);

  const [form, setForm] = useState({
    type: allowedTypes[0]?.value || "training",
    title: "",
    description: "",
    hostUsername: "",
    coHostsText: "",
    startsAtDate: "",
    startsAtHour: "00",
    durationMinutes: defaultSessionDuration(allowedTypes[0]?.value || "training"),
  });

  function submit(e) {
    e.preventDefault();
    const coHosts = form.coHostsText.split(",").map((s) => s.trim()).filter(Boolean);
    onCreate({
      type: form.type,
      title: form.title,
      description: form.description,
      hostUsername: form.hostUsername,
      coHosts,
      startsAt: toIsoDateTime(form.startsAtDate, form.startsAtHour),
      durationMinutes: hasCustomSessionDuration(form.type)
        ? Number(form.durationMinutes)
        : defaultSessionDuration(form.type),
    });
  }

  if (allowedTypes.length === 0) {
    return <p className="auth-hint">You don't have permission to host any session type yet. Ask an admin to grant one in the Whitelist tab.</p>;
  }

  return (
    <form className="posting-form" onSubmit={submit}>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, durationMinutes: defaultSessionDuration(e.target.value) })}>
            {allowedTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm" style={{ gridColumn: "1 / -1" }}>
          <label>Description (optional — shown on the public board and in-game)</label>
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="field-sm"><label>Host (username)</label><input value={form.hostUsername} onChange={(e) => setForm({ ...form, hostUsername: e.target.value })} required /></div>
        <div className="field-sm"><label>Co-hosts (comma-separated)</label><input value={form.coHostsText} onChange={(e) => setForm({ ...form, coHostsText: e.target.value })} /></div>
        <div className="field-sm"><label>Date</label><input type="date" value={form.startsAtDate} onChange={(e) => setForm({ ...form, startsAtDate: e.target.value })} required /></div>
        <div className="field-sm"><label>Hour</label><select value={form.startsAtHour} onChange={(e) => setForm({ ...form, startsAtHour: e.target.value })}>{HOUR_OPTIONS.map((hour) => <option key={hour} value={hour}>{hour}</option>)}</select></div>
        {hasCustomSessionDuration(form.type) ? (
          <div className="field-sm"><label>Duration (minutes)</label><input type="number" min="1" step="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} required /></div>
        ) : (
          <div className="field-sm"><label>Duration</label><div>{defaultSessionDuration(form.type)} minutes (fixed)</div></div>
        )}
      </div>
      <button className="btn btn-primary">Create session</button>
    </form>
  );
}