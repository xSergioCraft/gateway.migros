"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { HostRow, TYPE_COLOR, formatWhen } from "@/components/shared";

export function TrainingView() {
  const { authUser, openProfile, settings } = useSite();
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  // Refresh every 10 seconds so the button opens and locks by itself.
  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch("/api/training", { cache: "no-store" });
        if (!res.ok) throw new Error(res.status);
        const json = await res.json();
        if (alive) { setData(json); setFailed(false); }
      } catch {
        if (alive) setFailed(true);
      }
    }
    load();
    const timer = setInterval(load, 10000);
    return () => { alive = false; clearInterval(timer); };
  }, [authUser]);

  function action(t) {
    if (!authUser) {
      return <button className="btn btn-ghost btn-sm" onClick={openProfile}>Sign in to join</button>;
    }
    if (t.locked) {
      return <button className="btn btn-ghost btn-sm" disabled>{t.lockReason === "full" ? "Locked — full" : "Locked — started"}</button>;
    }
    if (!t.canJoin) {
      const time = new Date(t.opensAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      return <button className="btn btn-ghost btn-sm" disabled>Opens at {time}</button>;
    }
    if (!t.joinUrl) return <span className="job-req">Join link not set up yet</span>;
    return (
      <a className="btn btn-amber btn-sm" href={t.joinUrl} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "none" }}>
        Join training
      </a>
    );
  }

  return (
    <div className="staff-wrap mh-subpage schedule-subpage">
      <Link href="/" className="back-link">&larr; Back to home</Link>
      <div className="staff-head">
        <h1 className="role-title">Training Hub</h1>
      </div>
      <p className="auth-hint" style={{ marginBottom: 20 }}>
        Joining opens 10 minutes before the start (15 for rank 13+). A training locks at its start time or when it is full.
      </p>

      {failed && <p className="auth-error">Couldn&apos;t refresh trainings. Retrying…</p>}
      {data && data.trainings.length === 0 && <p className="auth-hint">No trainings scheduled right now.</p>}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {data?.trainings.map((t) => (
          <div className="job-card session-card" key={t.id}>
            <div className="job-stub" style={{ background: TYPE_COLOR.training }}></div>
            <div className="job-body">
              <div className="job-top">
                <div>
                  <p className="job-dept" style={{ color: TYPE_COLOR.training }}>Training</p>
                  <p className="job-title">{t.title}</p>
                </div>
                {t.delayed && <span className="status-pill delayed">Delayed</span>}
              </div>
              {t.description && <p className="session-description">{t.description}</p>}
              <HostRow hostUsername={t.hostUsername} coHosts={t.coHosts} />
              <div className="job-foot">
                <span className="job-req">{formatWhen(t, settings)}</span>
                {action(t)}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}