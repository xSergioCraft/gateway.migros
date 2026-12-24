"use client";

import { useEffect, useState, Fragment } from "react";
import { RichText } from "@/components/shared";

export function ApplicationsTab() {
  const [apps, setApps] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [notes, setNotes] = useState({}); // applicationId -> draft note text

  useEffect(() => { load(); }, []);

  async function load() {
    const res = await fetch("/api/staff/applications");
    const data = await res.json();
    setApps(data.applications || []);
  }

  async function setStatus(id, status) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, note: notes[id] || "" }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert("Couldn't update status: " + (data.error || "unknown error"));
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id) {
    if (!confirm("Delete this application permanently? This can't be undone.")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/applications/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Couldn't delete this application.");
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (apps === null) return <p className="auth-hint">Loading...</p>;
  if (apps.length === 0) return <p className="auth-hint">No applications yet.</p>;

  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead>
          <tr><th>Posting</th><th>Applicant</th><th>Status</th><th>Submitted</th><th></th></tr>
        </thead>
        <tbody>
          {apps.map((a) => (
            <Fragment key={a.id}>
              <tr>
                <td>{a.job_slug}</td>
                <td>@{a.users?.roblox_username || "?"}</td>
                <td><span className={"status-chip " + a.status}>{a.status}</span></td>
                <td>{new Date(a.submitted_at).toLocaleString()}</td>
                <td>
                  <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(openId === a.id ? null : a.id)}>
                    {openId === a.id ? "Hide" : "View"}
                  </button>
                </td>
              </tr>
              {openId === a.id && (
                <tr>
                  <td colSpan={5}>
                    <div className="answers-box">
                      {Object.entries(a.answers || {}).map(([qid, val]) => (
                        <div key={qid} className="answer-item">
                          <div className="answer-q"><RichText text={a.questionLabels?.[qid] || qid} /></div>
                          <div className="answer-v">{Array.isArray(val) ? val.join(", ") : val}</div>
                        </div>
                      ))}

                      {a.staff_note && (
                        <div className="answer-item">
                          <div className="answer-q">EXISTING NOTE (from @{a.decided_by || "?"})</div>
                          <div className="answer-v">{a.staff_note}</div>
                        </div>
                      )}

                      {a.canDecide && (
                        <div className="field-sm">
                          <label>Note to include in the accept/reject DM (optional)</label>
                          <textarea
                            rows={2}
                            placeholder="e.g. Great answers, welcome aboard! / Please reapply after gaining more experience."
                            value={notes[a.id] ?? a.staff_note ?? ""}
                            onChange={(e) => setNotes({ ...notes, [a.id]: e.target.value })}
                          />
                        </div>
                      )}

                      <div className="staff-actions">
                        {a.canDecide && (
                          <>
                            <button className="btn btn-primary btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a.id, "accepted")}>Accept</button>
                            <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a.id, "rejected")}>Reject</button>
                            <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => setStatus(a.id, "pending")}>Mark pending</button>
                          </>
                        )}
                        {a.canDelete && (
                          <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => remove(a.id)}>Delete</button>
                        )}
                        {!a.canDecide && !a.canDelete && (
                          <span style={{ fontSize: 12, color: "var(--muted)" }}>View only - no decide/delete permission for this form.</span>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
