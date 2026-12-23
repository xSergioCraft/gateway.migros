"use client";

import { useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { LOA_INTRO, LOA_REQUIREMENTS } from "@/lib/loaPolicy";

export function LoaPage({ staff }) {
  const { authUser, openProfile, fetchMe } = useSite();
  const canRequest = (staff?.permissions || []).includes("loa.request");
  const [form, setForm] = useState({ startDate: "", endDate: "", reason: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/loa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't submit your request.");
        return;
      }
      setSubmitted(true);
      setForm({ startDate: "", endDate: "", reason: "" });
      await fetchMe();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-wrap mh-subpage loa-subpage">
      <Link href="/" className="back-link">&larr; Back to home</Link>
      <h1 className="role-title">Leave of Absence</h1>
      <p className="auth-hint" style={{ marginBottom: 20 }}>{LOA_INTRO}</p>

      <div className="role-block">
        <h3>Requirements</h3>
        <ul>{LOA_REQUIREMENTS.map((r, i) => <li key={i}>{r}</li>)}</ul>
      </div>

      <div className="form-card" style={{ position: "static", maxWidth: 520 }}>
        <div className="form-card-head">
          <h2>Request a LOA</h2>
          <p>Tell us when you'll be away and why.</p>
        </div>
        <div className="form-card-body">
          {!authUser ? (
            <>
              <p className="auth-hint">Sign in with your Migros Corporation account to submit a request.</p>
              <button className="btn btn-amber btn-block" onClick={openProfile}>Sign in or create an account</button>
            </>
          ) : !canRequest ? (
            <p className="auth-hint">You don't currently have permission to submit LOA requests. Contact an admin if you believe this is a mistake.</p>
          ) : submitted ? (
            <div className="confirm-box" style={{ padding: "10px 0" }}>
              <div className="stamp">✓</div>
              <h3>Request submitted</h3>
              <p>Staff have been notified. You'll get a DM (if you've linked Discord) once it's reviewed, and you can always check the status from your profile.</p>
            </div>
          ) : (
            <form onSubmit={submit}>
              {error && <div className="auth-error">{error}</div>}
              <p className="auth-hint">Current rank on file: <b>{authUser.role}</b></p>
              <div className="posting-grid">
                <div className="field-sm">
                  <label>Start date</label>
                  <input type="date" required value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
                </div>
                <div className="field-sm">
                  <label>End date</label>
                  <input type="date" required value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
                </div>
              </div>
              <div className="field-sm">
                <label>Reason</label>
                <textarea rows={4} required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
              </div>
              <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Submitting..." : "Submit request"}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
