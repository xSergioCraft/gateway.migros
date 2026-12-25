"use client";

import { useState } from "react";
import Link from "next/link";
import { AccountsTab } from "@/components/staff/AccountsTab";
import { ApplicationsTab } from "@/components/staff/ApplicationsTab";
import { BlacklistTab } from "@/components/staff/BlacklistTab";
import { LoaTab } from "@/components/staff/LoaTab";
import { LoadingScreenTab } from "@/components/staff/LoadingScreenTab";
import { LogsTab } from "@/components/staff/LogsTab";
import { MaintenanceTab } from "@/components/staff/MaintenanceTab";
import { NoticesTab } from "@/components/staff/NoticesTab";
import { PostingsTab } from "@/components/staff/PostingsTab";
import { SessionsTab } from "@/components/staff/SessionsTab";
import { WhitelistTab } from "@/components/staff/WhitelistTab";

export function StaffPanel({ staff, onPostingsChanged }) {
  const perms = new Set(staff.permissions || []);
  const has = (p) => perms.has(p);
  const hasAnyForms = [...perms].some((p) => p === "forms.manage" || p.startsWith("forms.manage:"));
  const hasAnyApplications = [...perms].some((p) => p === "applications.view" || /^applications\.(view|decide|delete):/.test(p));
  const TABS = [
    { key: "applications", label: "Applications", visible: hasAnyApplications },
    { key: "loa", label: "LOA", visible: has("loa.view") },
    { key: "postings", label: "Forms", visible: hasAnyForms },
    { key: "blacklist", label: "Blacklist", visible: has("blacklist.manage") },
    { key: "sessions", label: "Sessions", visible: has("sessions.manage") },
    { key: "whitelist", label: "Whitelist", visible: has("whitelist.manage") },
    { key: "loadingscreen", label: "Loading screen", visible: has("loadingscreen.manage") || has("loadingscreen.notes") },
    { key: "maintenance", label: "Maintenance", visible: has("maintenance.manage") },
    { key: "notices", label: "Notices", visible: has("notices.send") },
    { key: "accounts", label: "Accounts", visible: has("accounts.reset_verification") },
    { key: "logs", label: "Logs", visible: has("logs.view") },
  ];
  const visibleTabs = TABS.filter((t) => t.visible);
  const [tab, setTab] = useState(visibleTabs[0]?.key || "applications");

  return (
    <div className="staff-wrap mh-subpage staff-subpage">
      <Link href="/" className="back-link">&larr; Back to home</Link>
      <div className="staff-head">
        <h1 className="role-title">Staff panel</h1>
        <span className="level-badge manager">{perms.size} permission{perms.size === 1 ? "" : "s"}</span>
      </div>

      {visibleTabs.length === 0 ? (
        <p className="auth-hint">You're on the whitelist, but don't have any specific permissions yet. Ask an admin to grant some in the Whitelist tab.</p>
      ) : (
        <>
          <div className="staff-tabs">
            {visibleTabs.map((t) => (
              <button key={t.key} className={"staff-tab" + (tab === t.key ? " active" : "")} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </div>

          {tab === "applications" && hasAnyApplications && <ApplicationsTab />}
          {tab === "loa" && has("loa.view") && <LoaTab canDecide={has("loa.decide")} canDelete={has("loa.delete")} />}
          {tab === "postings" && hasAnyForms && <PostingsTab onPostingsChanged={onPostingsChanged} />}
          {tab === "blacklist" && has("blacklist.manage") && <BlacklistTab />}
          {tab === "sessions" && has("sessions.manage") && <SessionsTab permissions={perms} myUsername={staff.username} />}
          {tab === "whitelist" && has("whitelist.manage") && <WhitelistTab />}
          {tab === "loadingscreen" && (has("loadingscreen.manage") || has("loadingscreen.notes")) && <LoadingScreenTab />}
          {tab === "maintenance" && has("maintenance.manage") && <MaintenanceTab />}
          {tab === "notices" && has("notices.send") && <NoticesTab />}
          {tab === "accounts" && has("accounts.reset_verification") && (
            <AccountsTab canReset={has("accounts.reset_verification")} canDelete={has("accounts.reset_verification")} />
          )}
          {tab === "logs" && has("logs.view") && <LogsTab />}
        </>
      )}
    </div>
  );
}
