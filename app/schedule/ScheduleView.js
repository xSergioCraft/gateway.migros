"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { HostRow, SESSION_STATUS_LABEL, TYPE_COLOR, TYPE_LABEL, formatWhen } from "@/components/shared";

export function SessionsBoard({ sessions, authUser, onToggleRsvp, openProfile }) {
  const { settings } = useSite();
  const active = sessions.filter((s) => s.status !== "completed");
  const past = settings.hidePastSessions ? [] : sessions.filter((s) => s.status === "completed");

  return (
    <div className="staff-wrap mh-subpage schedule-subpage">
      <Link href="/" className="back-link">&larr; Back to home</Link>
      <div className="staff-head">
        <h1 className="role-title">Schedule Board</h1>
      </div>
      <p className="auth-hint" style={{ marginBottom: 20 }}>
        Trainings, shifts, events, and promotional shifts — synced with Discord and in-game.
      </p>

      {active.length === 0 ? (
        <p className="auth-hint">No sessions scheduled right now.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {active.map((s) => (
            <SessionCard key={s.id} s={s} authUser={authUser} onToggleRsvp={onToggleRsvp} openProfile={openProfile} />
          ))}
        </div>
      )}

      {past.length > 0 && (
        <>
          <h3 style={{ fontSize: 13, color: "var(--muted)", marginTop: 30, marginBottom: 12 }}>Recently finished</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, opacity: 0.6 }}>
            {past.map((s) => (
              <SessionCard key={s.id} s={s} authUser={authUser} onToggleRsvp={onToggleRsvp} openProfile={openProfile} readOnly />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function SessionCard({ s, authUser, onToggleRsvp, openProfile, readOnly }) {
  const { settings } = useSite();
  const full = s.capacity != null && s.rsvpCount >= s.capacity && !s.iAmGoing;
  return (
    <div className="job-card session-card">
      <div className="job-stub" style={{ background: TYPE_COLOR[s.type] || "var(--navy)" }}></div>
      <div className="job-body">
        <div className="job-top">
          <div>
            <p className="job-dept" style={{ color: TYPE_COLOR[s.type] || "var(--amber-deep)" }}>{TYPE_LABEL[s.type] || s.type}</p>
            <p className="job-title">{s.title}</p>
          </div>
          <span className={"status-pill " + s.status}>{SESSION_STATUS_LABEL[s.status]}</span>
        </div>
        {s.description && <p className="session-description">{s.description}</p>}
        <HostRow hostUsername={s.hostUsername} coHosts={s.coHosts} />
        <div className="job-foot">
          <span className="job-req">
            {formatWhen(s, settings)} · {s.durationMinutes}m {s.capacity != null && `· ${s.rsvpCount}/${s.capacity} spots`}
          </span>
          {!readOnly && s.status !== "completed" && (
            authUser ? (
              <button
                className={s.iAmGoing ? "btn btn-ghost btn-sm" : "btn btn-amber btn-sm"}
                disabled={full}
                onClick={() => onToggleRsvp(s.id)}
              >
                {s.iAmGoing ? "Cancel Notify" : full ? "Full" : "Notify Me"}
              </button>
            ) : (
              <button className="btn btn-ghost btn-sm" onClick={openProfile}>Sign in to get notified</button>
            )
          )}
        </div>
      </div>
    </div>
  );
}


export function ScheduleView() {
  const { authUser, openProfile } = useSite();
  const [sessions, setSessions] = useState([]);

  useEffect(() => { fetchSessions(); }, []);

  async function fetchSessions() {
    const res = await fetch("/api/sessions");
    const data = await res.json();
    setSessions(data.sessions || []);
  }

  async function toggleRsvp(id) {
    const res = await fetch(`/api/sessions/${id}`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Couldn't update your notification signup.");
      return;
    }
    await fetchSessions();
  }

  return <SessionsBoard sessions={sessions} authUser={authUser} onToggleRsvp={toggleRsvp} openProfile={openProfile} />;
}
