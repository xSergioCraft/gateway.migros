"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { ProfileCard } from "@/components/profile/ProfileCard";

const NOTICES = {
  "hidden-self": "Staff hid your profile. Only you and moderators can see this page.",
  "hidden-staff": "This profile is hidden from members. You can see it because of your moderation permissions.",
  "private-staff": "This profile is private. You can see it because of your moderation permissions.",
};

export default function ProfileView({ username }) {
  const { authUser, authLoading, openProfile, openSettings, staff } = useSite();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    if (authLoading) return;
    let alive = true;
    setState({ loading: true });
    fetch("/api/profile/" + encodeURIComponent(username))
      .then(async (res) => ({ ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) }))
      .then((r) => alive && setState({ loading: false, ...r }))
      .catch(() => alive && setState({ loading: false, ok: false, status: 0, data: { error: "Couldn't load this profile." } }));
    return () => { alive = false; };
    // reload when the viewer or their own saved profile changes
  }, [username, authLoading, authUser?.username, authUser?.card]);

  if (state.loading) return <p className="pf-state">Loading profile…</p>;

  if (!state.ok) {
    return (
      <div className="pf-state">
        <h2>{state.status === 404 ? "Profile not found" : state.status === 401 ? "Sign in to see this profile" : "Something went wrong"}</h2>
        <p>{state.data?.error}</p>
        {state.data?.requiresLogin && <button className="btn btn-amber btn-sm" onClick={openProfile}>Sign in</button>}
      </div>
    );
  }

  const { card, isSelf, notice } = state.data;
  return (
    <>
      {notice && <div className="pf-notice pf-notice-info" style={{ marginTop: 14 }}>{NOTICES[notice]}</div>}
      <div style={{ marginTop: 14 }}>
        <ProfileCard card={card} />
      </div>
      <div className="pf-page-actions">
        {isSelf && <button className="btn btn-amber btn-sm" onClick={() => openSettings("profile")}>Edit my profile</button>}
        {!isSelf && staff && (staff.permissions || []).some((p) => p.startsWith("accounts.") || p.startsWith("profiles.") || p.startsWith("badges.")) && (
          <Link href="/staff" className="btn btn-ghost btn-sm">Manage in staff panel</Link>
        )}
      </div>
    </>
  );
}
