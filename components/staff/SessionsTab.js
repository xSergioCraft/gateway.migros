"use client";

import { useEffect, useState } from "react";
import { HostRow, TYPE_COLOR, TYPE_LABEL } from "@/components/shared";

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function startOfWeek(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // shift back to Monday
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function SessionsTab({ permissions, myUsername }) {
  const [subTab, setSubTab] = useState("board"); // "board" | "recurring"
  const [sessions, setSessions] = useState(null);
  const [recurrences, setRecurrences] = useState(null);
  const [showNewSession, setShowNewSession] = useState(false);
  const [showNewRecurring, setShowNewRecurring] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [showMineOnly, setShowMineOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [attendees, setAttendees] = useState(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    const [sRes, rRes] = await Promise.all([
      fetch("/api/staff/sessions"),
      fetch("/api/staff/session-recurrences"),
    ]);
    const sData = await sRes.json();
    const rData = await rRes.json();
    setSessions(sData.sessions || []);
    setRecurrences(rData.recurrences || []);
  }

  async function createSession(payload) {
    const res = await fetch("/api/staff/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) { alert("Couldn't create session: " + (data.error || "unknown error")); return; }
    setShowNewSession(false);
    await load();
  }

  async function createRecurrence(payload) {
    const res = await fetch("/api/staff/session-recurrences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) { alert("Couldn't create recurring session: " + (data.error || "unknown error")); return; }
    setShowNewRecurring(false);
    await load();
  }

  async function toggleRecurrence(id, active) {
    const res = await fetch(`/api/staff/session-recurrences/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (!res.ok) { const d = await res.json(); alert("Couldn't update: " + (d.error || "unknown error")); return; }
    await load();
  }

  async function deleteRecurrence(id) {
    if (!confirm("Stop this recurring session? Sessions already generated from it are kept - this just stops making new ones.")) return;
    const res = await fetch(`/api/staff/session-recurrences/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); alert("Couldn't delete: " + (d.error || "unknown error")); return; }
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

  if (sessions === null || recurrences === null) return <p className="auth-hint">Loading...</p>;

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
        <button className={"staff-tab" + (subTab === "board" ? " active" : "")} onClick={() => setSubTab("board")}>Board</button>
        <button className={"staff-tab" + (subTab === "recurring" ? " active" : "")} onClick={() => setSubTab("recurring")}>Recurring</button>
        <span style={{ flex: 1 }} />
        {subTab === "board" ? (
          <button className="btn btn-amber btn-sm" onClick={() => { setShowNewSession((v) => !v); setShowNewRecurring(false); }}>
            {showNewSession ? "Cancel" : "+ New session"}
          </button>
        ) : (
          <button className="btn btn-amber btn-sm" onClick={() => { setShowNewRecurring((v) => !v); setShowNewSession(false); }}>
            {showNewRecurring ? "Cancel" : "+ New recurring session"}
          </button>
        )}
      </div>

      {showNewSession && <NewSessionForm onCreate={createSession} permissions={permissions} />}
      {showNewRecurring && <RecurringSessionForm onCreate={createRecurrence} permissions={permissions} />}

      {subTab === "recurring" ? (
        <RecurringList recurrences={recurrences} onToggle={toggleRecurrence} onDelete={deleteRecurrence} />
      ) : (
        <>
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
                              {s.rsvpCount} signed up{s.capacity != null ? `/${s.capacity}` : ""}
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
                    {selected.capacity != null && ` · capacity ${selected.capacity}`}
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
        </>
      )}
    </div>
  );
}

function toLocalInput(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function EditSessionForm({ session, permissions, onSave, onCancel }) {
  const canEditAll = permissions?.has("sessions.edit_all");
  const allowedTypes = SESSION_TYPES.filter(
    (t) => canEditAll || t.value === session.type || permissions?.has(t.permKey) || permissions?.has("sessions.host.all")
  );

  const [form, setForm] = useState({
    type: session.type,
    title: session.title,
    description: session.description || "",
    hostUsername: session.hostUsername,
    coHostsText: (session.coHosts || []).join(", "),
    startsAt: toLocalInput(session.startsAt),
    durationMinutes: session.durationMinutes,
    capacity: session.capacity ?? "",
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
      startsAt: new Date(form.startsAt).toISOString(),
      durationMinutes: Number(form.durationMinutes) || 60,
      capacity: form.capacity === "" ? null : Number(form.capacity),
    });
    setSaving(false);
  }

  return (
    <form className="posting-form" onSubmit={submit} style={{ marginTop: 6 }}>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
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
        <div className="field-sm"><label>Date & time</label><input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} required /></div>
        <div className="field-sm"><label>Duration (minutes)</label><input type="number" min="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} required /></div>
        <div className="field-sm"><label>Capacity (empty = unlimited)</label><input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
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

function RecurringList({ recurrences, onToggle, onDelete }) {
  if (recurrences.length === 0) return <p className="auth-hint">No recurring sessions set up yet.</p>;
  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead><tr><th>Type</th><th>Title</th><th>Host</th><th>Every</th><th>Time (UTC)</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {recurrences.map((r) => (
            <tr key={r.id}>
              <td><span className="legend-dot" style={{ background: TYPE_COLOR[r.type], marginRight: 6 }}></span>{TYPE_LABEL[r.type]}</td>
              <td>{r.title}</td>
              <td>@{r.host_username}</td>
              <td>{WEEKDAY_LABELS[r.day_of_week]}</td>
              <td className="mono">{r.time_of_day}</td>
              <td>{r.active ? <span className="tag">active</span> : <span className="tag" style={{ background: "rgba(92,100,120,.15)", color: "var(--muted)" }}>paused</span>}</td>
              <td>
                <div className="staff-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => onToggle(r.id, !r.active)}>{r.active ? "Pause" : "Resume"}</button>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(r.id)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
    startsAt: "",
    durationMinutes: 60,
    capacity: "",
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
      startsAt: new Date(form.startsAt).toISOString(),
      durationMinutes: Number(form.durationMinutes) || 60,
      capacity: form.capacity ? Number(form.capacity) : null,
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
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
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
        <div className="field-sm"><label>Date & time</label><input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} required /></div>
        <div className="field-sm"><label>Duration (minutes)</label><input type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} /></div>
        <div className="field-sm"><label>Capacity (empty = unlimited)</label><input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
      </div>
      <button className="btn btn-primary">Create session</button>
    </form>
  );
}

function RecurringSessionForm({ onCreate, permissions }) {
  const allowedTypes = useAllowedTypes(permissions);

  const [form, setForm] = useState({
    type: allowedTypes[0]?.value || "training",
    title: "",
    hostUsername: "",
    coHostsText: "",
    dayOfWeek: 1,
    timeOfDay: "19:00",
    durationMinutes: 60,
    capacity: "",
  });

  function submit(e) {
    e.preventDefault();
    const coHosts = form.coHostsText.split(",").map((s) => s.trim()).filter(Boolean);
    onCreate({
      type: form.type,
      title: form.title,
      hostUsername: form.hostUsername,
      coHosts,
      dayOfWeek: Number(form.dayOfWeek),
      timeOfDay: form.timeOfDay,
      durationMinutes: Number(form.durationMinutes) || 60,
      capacity: form.capacity ? Number(form.capacity) : null,
    });
  }

  if (allowedTypes.length === 0) {
    return <p className="auth-hint">You don't have permission to host any session type yet. Ask an admin to grant one in the Whitelist tab.</p>;
  }

  return (
    <form className="posting-form" onSubmit={submit}>
      <p className="auth-hint" style={{ marginTop: 0 }}>
        This creates a new session automatically every week on the day/time below - kept generated about 4 weeks
        ahead at all times. Time is in <b>UTC</b> (not your local time) to keep it unambiguous.
      </p>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {allowedTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm"><label>Host (username)</label><input value={form.hostUsername} onChange={(e) => setForm({ ...form, hostUsername: e.target.value })} required /></div>
        <div className="field-sm"><label>Co-hosts (comma-separated)</label><input value={form.coHostsText} onChange={(e) => setForm({ ...form, coHostsText: e.target.value })} /></div>
        <div className="field-sm">
          <label>Repeats every</label>
          <select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
            {WEEKDAY_LABELS.map((label, idx) => <option key={idx} value={idx}>{label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Time (UTC)</label><input type="time" value={form.timeOfDay} onChange={(e) => setForm({ ...form, timeOfDay: e.target.value })} required /></div>
        <div className="field-sm"><label>Duration (minutes)</label><input type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} /></div>
        <div className="field-sm"><label>Capacity (empty = unlimited)</label><input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
      </div>
      <button className="btn btn-primary">Create recurring session</button>
    </form>
  );
}
