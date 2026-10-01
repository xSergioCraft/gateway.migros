"use client";

import { useEffect, useState, Fragment } from "react";

export function LoaTab({ canDecide, canDelete }) {
  const [items, setItems] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [notes, setNotes] = useState({});

  useEffect(() => { load(); }, []);

  async function load() {
    const res = await fetch("/api/staff/loa");
    const data = await res.json();
    setItems(data.loaRequests || []);
  }

  async function setStatus(id, status) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/loa/${id}`, {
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
    if (!confirm("Delete this LOA request permanently? This can't be undone.")) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/loa/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json();
        alert(data.error || "Couldn't delete this request.");
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (items === null) return <p className="auth-hint">Loading...</p>;
  if (items.length === 0) return <p className="auth-hint">No LOA requests yet.</p>;

  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead>
          <tr><th>Requester</th><th>Rank</th><th>Dates</th><th>Status</th><th>Submitted</th><th></th></tr>
        </thead>
        <tbody>
          {items.map((l) => (
            <Fragment key={l.id}>
              <tr>
                <td>@{l.users?.roblox_username || "?"}</td>
                <td>{l.rank_at_time}</td>
                <td>{l.start_date} → {l.end_date}</td>
                <td><span className={"status-chip " + l.status}>{l.status}</span></td>
                <td>{new Date(l.submitted_at).toLocaleString()}</td>
                <td>
                  <button className="btn btn-ghost btn-sm" onClick={() => setOpenId(openId === l.id ? null : l.id)}>
                    {openId === l.id ? "Hide" : "View"}
                  </button>
                </td>
              </tr>
              {openId === l.id && (
                <tr>
                  <td colSpan={6}>
                    <div className="answers-box">
                      <div className="answer-item">
                        <div className="answer-q">REASON</div>
                        <div className="answer-v">{l.reason}</div>
                      </div>

                      {l.staff_note && (
                        <div className="answer-item">
                          <div className="answer-q">EXISTING NOTE (from @{l.decided_by || "?"})</div>
                          <div className="answer-v">{l.staff_note}</div>
                        </div>
                      )}

                      {canDecide && (
                        <div className="field-sm">
                          <label>Note to include in the accept/reject DM (optional)</label>
                          <textarea
                            rows={2}
                            placeholder="e.g. Approved, enjoy your break! / Please give more notice next time."
                            value={notes[l.id] ?? l.staff_note ?? ""}
                            onChange={(e) => setNotes({ ...notes, [l.id]: e.target.value })}
                          />
                        </div>
                      )}

                      <div className="staff-actions">
                        {canDecide && (
                          <>
                            <button className="btn btn-primary btn-sm" disabled={busyId === l.id} onClick={() => setStatus(l.id, "accepted")}>Accept</button>
                            <button className="btn btn-ghost btn-sm" disabled={busyId === l.id} onClick={() => setStatus(l.id, "rejected")}>Reject</button>
                            <button className="btn btn-ghost btn-sm" disabled={busyId === l.id} onClick={() => setStatus(l.id, "pending")}>Mark pending</button>
                          </>
                        )}
                        {canDelete && (
                          <button className="btn btn-ghost btn-sm" disabled={busyId === l.id} onClick={() => remove(l.id)}>Delete</button>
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
