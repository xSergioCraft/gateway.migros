"use client";

import Link from "next/link";
import { useSite } from "@/components/SiteShell";

// Shown by protected pages when the server-side permission check fails.
// reason: "anonymous" (not signed in) | "forbidden" (signed in, no permission)
export function AccessGate({ reason, area = "this page" }) {
  const { openProfile } = useSite();
  return (
    <div className="staff-wrap mh-subpage access-subpage">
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
        <p className="auth-hint">
          Your account doesn't have permission to open {area}. If you think this is a mistake, ask an admin to
          check the Whitelist.
        </p>
      )}
    </div>
  );
}
