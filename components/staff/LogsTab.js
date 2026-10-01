"use client";

import { useEffect, useState } from "react";

export function LogsTab() {
  const [logs, setLogs] = useState(null);

  useEffect(() => {
    fetch("/api/staff/logs").then((r) => r.json()).then((d) => setLogs(d.logs || []));
  }, []);

  if (logs === null) return <p className="auth-hint">Loading...</p>;
  if (logs.length === 0) return <p className="auth-hint">No activity logged yet.</p>;

  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Target</th><th>Details</th></tr></thead>
        <tbody>
          {logs.map((l) => (
            <tr key={l.id}>
              <td>{new Date(l.created_at).toLocaleString()}</td>
              <td>{l.actor_username ? "@" + l.actor_username : "—"}</td>
              <td className="mono">{l.action}</td>
              <td>{l.target || "—"}</td>
              <td className="mono">{l.details ? JSON.stringify(l.details) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
