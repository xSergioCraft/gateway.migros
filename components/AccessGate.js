"use client";

import Link from "next/link";
import { useSite } from "@/components/SiteShell";

// Shown by protected pages when the server-side permission check fails.
// reason: "anonymous" (not signed in) | "forbidden" (signed in, no permission)
export function AccessGate({ reason, why, area = "this page" }) {
  const { openProfile } = useSite();
  return (
    <div className="staff-wrap">
      <Link href="/" className="back-link">&larr; Back to home</Link>
      <h1 className="role-title">{reason === "anonymous" ? "Sign in required" : "No access"}</h1>
      {reason === "anonymous" ? (
        <>
          <p className="auth-hint" style={{ marginBottom: 16 }}>
            You need to sign in with your Migros Corporation account to open {area}.
          </p>
          <button className="btn btn-amber" onClick={openProfile}>Sign in</button>
        </>
      ) : (
        <>
          {why === "role_unavailable" ? (
            <p className="auth-hint">
              We couldn't reach Roblox to check your group role just now, so we can't tell what you're allowed to
              open. This is temporary: reload in a minute.
            </p>
          ) : (
            <p className="auth-hint">
              Your account doesn't have permission to open {area}. If you think this is a mistake, ask an admin to
              check the Whitelist.
            </p>
          )}
          <p style={{ marginTop: 14 }}>
            <button className="btn btn-amber btn-sm" onClick={() => window.location.reload()}>Reload</button>{" "}
            <a className="btn btn-ghost btn-sm" href="/api/account/diagnostics" target="_blank" rel="noreferrer">Run diagnostics</a>
          </p>
        </>
      )}
    </div>
  );
}
