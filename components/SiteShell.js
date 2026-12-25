"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCountdown } from "./shared";
import SettingsModal from "./SettingsModal";
import { Icon, BrandMark } from "./HomeParts";
import { NoticePopup } from "./NoticePopup";
import { DEFAULT_SETTINGS, normalizeSettings } from "@/lib/userSettings";

// Paths that require staff permissions. If the user logs out while on one of
// them we send them home instead of leaving them on an "access denied" page.
const PROTECTED_PREFIXES = ["/staff", "/loa"];

const PREFS_KEY = "migros_prefs"; // local cache so the theme applies before /api/auth/me answers

const SiteContext = createContext(null);

// Shared session state (who's logged in, staff permissions, maintenance flag,
// the sign-in panel). Every page reads it with useSite() instead of keeping
// its own copy, so logging in once updates the whole site.
export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite must be used inside <SiteProvider>");
  return ctx;
}

export function SiteProvider({ children, overlay = null }) {
  const router = useRouter();
  const pathname = usePathname();

  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [staff, setStaff] = useState(null);
  const [passwordChangeRequired, setPasswordChangeRequired] = useState(false);
  const [passwordChangeUsername, setPasswordChangeUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [authTab, setAuthTab] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [registerStep, setRegisterStep] = useState(1);
  const [registerData, setRegisterData] = useState(null);
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerPassword, setRegisterPassword] = useState("");

  const [maintenance, setMaintenance] = useState(null);
  const [notices, setNotices] = useState([]);
  const [noticeAckBusy, setNoticeAckBusy] = useState(false);
  const [noticeAckError, setNoticeAckError] = useState("");

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [saveState, setSaveState] = useState(""); // "", "saving", "saved", "error"

  const fetchMe = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setAuthUser(data.user);
      setPasswordChangeRequired(Boolean(data.passwordChangeRequired));
      setPasswordChangeUsername(data.username || "");
      if (data.user) setSettings(normalizeSettings(data.user.settings));
      if (data.user) {
        const sRes = await fetch("/api/staff/me");
        const sData = await sRes.json();
        setStaff(sData.staff);
        const noticesRes = await fetch("/api/notices");
        const noticesData = await noticesRes.json();
        if (noticesRes.ok) {
          setNotices(noticesData.notices || []);
        } else {
          console.error("Couldn't load notices", noticesData.error);
          setNotices([]);
        }
      } else {
        setStaff(null);
        setNotices([]);
      }
      return data.user;
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const fetchMaintenance = useCallback(async () => {
    const res = await fetch("/api/maintenance");
    const data = await res.json();
    setMaintenance(data);
  }, []);

  useEffect(() => {
    fetchMe();
    fetchMaintenance();
    const id = setInterval(fetchMaintenance, 30000); // re-check periodically in case staff flips it while someone's browsing
    return () => clearInterval(id);
  }, [fetchMe, fetchMaintenance]);

  // Apply theme / density / motion to <html> and cache them for the next page load.
  useEffect(() => {
    const el = document.documentElement;
    el.dataset.theme = settings.theme;
    el.dataset.density = settings.density;
    el.dataset.motion = settings.reduceMotion ? "reduced" : "full";
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({ theme: settings.theme, density: settings.density, reduceMotion: settings.reduceMotion })
      );
    } catch {}
  }, [settings.theme, settings.density, settings.reduceMotion]);

  // Optimistic update: the UI changes immediately, then the change is saved to the account.
  async function updateSettings(patch) {
    const previous = settings;
    setSettings((s) => normalizeSettings({ ...patch, notify: { ...s.notify, ...(patch.notify || {}) } }, s));
    setSaveState("saving");
    try {
      const res = await fetch("/api/account/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSettings(data.settings);
      setSaveState("saved");
    } catch {
      setSettings(previous);
      setSaveState("error");
    }
  }

  function openSettings() {
    setProfileOpen(false);
    setSaveState("");
    setSettingsOpen(true);
  }

  function openProfile() {
    setProfileOpen(true);
    setAuthTab("login");
  }

  function resetAuthFlow() {
    setAuthError("");
    setRegisterStep(1);
    setRegisterData(null);
    setRegisterUsername("");
    setRegisterPassword("");
    setLoginForm({ username: "", password: "" });
  }

  // After signing in, re-run the server-side permission check of the page the
  // user is on (e.g. /staff was showing "sign in required").
  async function afterAuthChange() {
    const user = await fetchMe();
    setProfileOpen(false);
    setPasswordChangeRequired(false);
    setPasswordChangeUsername("");
    setNewPassword("");
    setConfirmNewPassword("");
    resetAuthFlow();
    const start = user?.settings?.startPage;
    if (start && start !== "/" && pathname === "/") {
      router.push(start);
      return;
    }
    router.refresh();
  }

  async function handleLogin(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Something went wrong.");
        return;
      }
      if (data.passwordChangeRequired) {
        setPasswordChangeRequired(true);
        const meRes = await fetch("/api/auth/me");
        const meData = await meRes.json();
        setPasswordChangeUsername(meData.username || loginForm.username);
        setProfileOpen(true);
        setAuthTab("login");
        setAuthError("");
        return;
      }
      await afterAuthChange();
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRegisterStart(e) {
    e.preventDefault();
    await requestCode();
  }

  async function requestCode() {
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth/register/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: registerUsername }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Something went wrong.");
        return;
      }
      setRegisterData(data);
      setRegisterStep(2);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRegisterComplete(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth/register/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ robloxId: registerData.robloxId, password: registerPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Something went wrong.");
        return;
      }
      await afterAuthChange();
    } finally {
      setAuthBusy(false);
    }
  }

  async function handlePasswordChange(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth/password/change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          newPassword,
          confirmPassword: confirmNewPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Couldn't change your password.");
        return;
      }
      await afterAuthChange();
    } catch {
      setAuthError("Network error. Please try again.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    setStaff(null);
    setNotices([]);
    setProfileOpen(false);
    setPasswordChangeRequired(false);
    setPasswordChangeUsername("");
    setNewPassword("");
    setConfirmNewPassword("");
    setSettingsOpen(false);
    setSettings(DEFAULT_SETTINGS);
    if (PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
      router.replace("/");
    } else {
      router.refresh();
    }
  }

  async function acknowledgeNotice() {
    const notice = notices[0];
    if (!notice || noticeAckBusy) return;
    setNoticeAckBusy(true);
    setNoticeAckError("");
    try {
      const res = await fetch(`/api/notices/${notice.id}/ack`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setNoticeAckError(data.error || "Couldn't save your acknowledgment. Please try again.");
        return;
      }
      setNotices((current) => current.filter((item) => item.id !== notice.id));
    } catch {
      setNoticeAckError("Couldn't save your acknowledgment. Please try again.");
    } finally {
      setNoticeAckBusy(false);
    }
  }

  const hasAnyLoaPermission = (staff?.permissions || []).some((p) => p.startsWith("loa."));
  const navClass = (href) => "btn btn-ghost btn-sm" + (pathname === href ? " nav-active" : "");

  const value = { authUser, authLoading, staff, maintenance, fetchMe, openProfile, settings, updateSettings, openSettings };

  // The home page ("/") has its own orange header and footer; every other page keeps the gateway top bar.
  const isHome = pathname === "/";

  // Same sign-in / account panel for both headers.
  const profilePanel = profileOpen || passwordChangeRequired ? (
    <ProfilePanel
      authUser={authUser}
      authTab={authTab}
      setAuthTab={setAuthTab}
      authBusy={authBusy}
      authError={authError}
      passwordChangeRequired={passwordChangeRequired}
      passwordChangeUsername={passwordChangeUsername}
      newPassword={newPassword}
      setNewPassword={setNewPassword}
      confirmNewPassword={confirmNewPassword}
      setConfirmNewPassword={setConfirmNewPassword}
      handlePasswordChange={handlePasswordChange}
      loginForm={loginForm}
      setLoginForm={setLoginForm}
      handleLogin={handleLogin}
      registerUsername={registerUsername}
      setRegisterUsername={setRegisterUsername}
      registerStep={registerStep}
      registerData={registerData}
      registerPassword={registerPassword}
      setRegisterPassword={setRegisterPassword}
      handleRegisterStart={handleRegisterStart}
      handleRegisterComplete={handleRegisterComplete}
      requestCode={requestCode}
      handleLogout={handleLogout}
      resetAuthFlow={resetAuthFlow}
      openSettings={openSettings}
    />
  ) : null;

  return (
    <SiteContext.Provider value={value}>
      <HomeTopbar
          authUser={authUser}
          authLoading={authLoading}
          staff={staff}
          hasAnyLoaPermission={hasAnyLoaPermission}
          pathname={pathname}
          onToggleProfile={() => setProfileOpen((v) => !v)}
          onSignIn={openProfile}
          profilePanel={profilePanel}
        />

      {settingsOpen && authUser && (
        <SettingsModal
          settings={settings}
          updateSettings={updateSettings}
          saveState={saveState}
          authUser={authUser}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {authUser && (
        <NoticePopup
          notice={notices[0]}
          count={notices.length}
          onAcknowledge={acknowledgeNotice}
          busy={noticeAckBusy}
          error={noticeAckError}
        />
      )}

      {maintenance?.active && !staff ? (
        <MaintenanceOverlay message={maintenance.message} countdownTo={maintenance.countdownTo} />
      ) : (
        children
      )}

      {!isHome && (
        <div className="mh-footer" role="contentinfo">
          <div className="mh-legal">
            <div className="mh-wrap">
              Migros Corporation is a Roblox Shopping Community and is not affiliated with, endorsed by, or connected to Migros Corporation SA or any real retail company.
            </div>
          </div>
        </div>
      )}

      {/* Full-screen overlays that must survive the maintenance swap above (the loading screen). */}
      {overlay}
    </SiteContext.Provider>
  );
}

// Orange header used only on the home page. Same account panel and permissions as the gateway top bar.
function HomeTopbar({ authUser, authLoading, staff, hasAnyLoaPermission, pathname, onToggleProfile, onSignIn, profilePanel }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { href: "/", label: "Home", current: pathname === "/" },
    { href: "/schedule", label: "Sessions", current: pathname === "/schedule" },
    { href: "/#departments", label: "Departments" },
    { href: "/careers", label: "Careers", current: pathname === "/careers" },
    ...(hasAnyLoaPermission ? [{ href: "/loa", label: "LOA", current: pathname === "/loa" }] : []),
    ...(staff ? [{ href: "/staff", label: "Staff panel", current: pathname === "/staff" }] : []),
  ];

  return (
    <header className="mh-header">
      <div className="mh-wrap mh-nav">
        <Link href="/" className="mh-brand" aria-label="Migros Corporation home">
          <BrandMark />
          <span className="mh-brand-text">
            <span className="mh-brand-name">Migros</span>
            <span className="mh-brand-sub">Corporation</span>
          </span>
        </Link>

        <nav className="mh-nav-links" aria-label="Main">
          {links.map((l) => (
            <Link key={l.label} href={l.href} aria-current={l.current ? "page" : undefined}>{l.label}</Link>
          ))}
        </nav>

        <div className="mh-nav-right">
          {authLoading ? null : authUser ? (
            <>
              <span className="mh-user">@{authUser.username}</span>
              <button type="button" className="mh-avatar" onClick={onToggleProfile} aria-label="Open your account">
                {authUser.avatarUrl ? <img src={authUser.avatarUrl} alt="" /> : <Icon name="user" />}
              </button>
            </>
          ) : (
            <button type="button" className="mh-signin" onClick={onSignIn}>
              <Icon name="login" />Sign in
            </button>
          )}
          <button
            type="button"
            className="mh-menu-btn"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            aria-controls="mh-mobile-menu"
            onClick={() => setMenuOpen((v) => !v)}
          >
            <Icon name="menu" />
          </button>
          {profilePanel}
        </div>
      </div>

      <div id="mh-mobile-menu" className={"mh-mobile-menu" + (menuOpen ? " open" : "")}>
        <div className="mh-wrap">
          <ul>
            {links.map((l) => (
              <li key={l.label}>
                <Link href={l.href} aria-current={l.current ? "page" : undefined} onClick={() => setMenuOpen(false)}>{l.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}


function MaintenanceOverlay({ message, countdownTo }) {
  const countdown = useCountdown(countdownTo);
  return (
    <div className="maintenance-overlay">
      <div className="maintenance-glow maintenance-glow-1"></div>
      <div className="maintenance-glow maintenance-glow-2"></div>
      <div className="maintenance-content">
        <div className="maintenance-mark">M</div>
        <div className="maintenance-brand">MIGROS CORPORATION</div>
        <h1 className="maintenance-title">Under maintenance</h1>
        <p className="maintenance-message">{message}</p>
        {countdown && (
          <>
            <div className="maintenance-countdown-label">BACK ONLINE IN</div>
            <div className="maintenance-countdown">{countdown}</div>
          </>
        )}
      </div>
    </div>
  );
}

function ProfilePanel({
  authUser, authTab, setAuthTab, authBusy, authError,
  passwordChangeRequired, passwordChangeUsername, newPassword, setNewPassword,
  confirmNewPassword, setConfirmNewPassword, handlePasswordChange,
  loginForm, setLoginForm, handleLogin,
  registerUsername, setRegisterUsername, registerStep, registerData,
  registerPassword, setRegisterPassword, handleRegisterStart, handleRegisterComplete,
  requestCode, handleLogout, resetAuthFlow, openSettings,
}) {
  if (passwordChangeRequired) {
    return (
      <div className="profile-panel">
        <div className="panel-head"><h3>Choose a new password</h3></div>
        <div className="panel-body">
          <p className="auth-hint">
            Welcome, @{passwordChangeUsername}. Your temporary password only lets you reach this step. Set a new password to continue.
          </p>
          {authError && <div className="auth-error">{authError}</div>}
          <form onSubmit={handlePasswordChange}>
            <div className="field-sm">
              <label>New password (min. 8 characters)</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
            <div className="field-sm">
              <label>Confirm new password</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(event) => setConfirmNewPassword(event.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>
              {authBusy ? "Changing password..." : "Change password and continue"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (authUser) {
    return (
      <div className="profile-panel">
        <div className="panel-head"><h3>Your account</h3></div>
        <div className="panel-body">
          <div className="identity-card">
            {authUser.avatarUrl && <img className="identity-avatar" src={authUser.avatarUrl} alt="" />}
            <div>
              <div className="identity-name">@{authUser.username}</div>
              <div className="identity-meta">Roblox ID: {authUser.robloxId}</div>
              <span className="identity-role">{authUser.role}</span>
            </div>
          </div>

          <div className="app-list">
            <h4>Application status</h4>
            {authUser.applications?.length ? (
              authUser.applications.map((a) => (
                <div className="app-row" key={a.job_slug}>
                  <span>{a.job_slug}</span>
                  <span className={"status-chip " + a.status}>{a.status}</span>
                </div>
              ))
            ) : (
              <div className="app-row"><span style={{ color: "var(--muted)" }}>No applications yet</span></div>
            )}
          </div>

          <div className="app-list">
            <h4>LOA status</h4>
            {authUser.loaRequests?.length ? (
              authUser.loaRequests.map((l) => (
                <div className="app-row" key={l.id}>
                  <span>{l.start_date} → {l.end_date}</span>
                  <span className={"status-chip " + l.status}>{l.status}</span>
                </div>
              ))
            ) : (
              <div className="app-row"><span style={{ color: "var(--muted)" }}>No LOA requests yet</span></div>
            )}
          </div>

          <DiscordLinkField initial={authUser.discordUserId} />

          <button className="btn btn-amber btn-block btn-sm" style={{ marginTop: 16 }} onClick={openSettings}>
            ⚙ Settings
          </button>
          <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 8 }} onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-panel">
      <div className="panel-head"><h3>Sign in to Migros Corporation</h3></div>
      <div className="panel-body">
        <div className="tabs">
          <button className={"tab-btn" + (authTab === "login" ? " active" : "")} onClick={() => { setAuthTab("login"); resetAuthFlow(); }}>Log in</button>
          <button className={"tab-btn" + (authTab === "register" ? " active" : "")} onClick={() => { setAuthTab("register"); resetAuthFlow(); }}>Create account</button>
        </div>

        {authError && <div className="auth-error">{authError}</div>}

        {authTab === "login" ? (
          <form onSubmit={handleLogin}>
            <div className="field-sm">
              <label>Roblox username</label>
              <input type="text" required value={loginForm.username} onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })} />
            </div>
            <div className="field-sm">
              <label>Password</label>
              <input type="password" required value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>{authBusy ? "Signing in..." : "Log in"}</button>
          </form>
        ) : registerStep === 1 ? (
          <form onSubmit={handleRegisterStart}>
            <p className="auth-hint">Enter your Roblox username. We'll give you six random words to add to your public bio to verify that you own the account.</p>
            <div className="field-sm">
              <label>Roblox username</label>
              <input type="text" required value={registerUsername} onChange={(e) => setRegisterUsername(e.target.value)} />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>{authBusy ? "Looking up..." : "Continue"}</button>
          </form>
        ) : (
          <form onSubmit={handleRegisterComplete}>
            <p className="auth-hint">
              Add these words to the bio on <strong>@{registerData?.username}</strong>, save it, and make sure your bio is public.
            </p>
            <div className="code-box">{registerData?.code}</div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={authBusy}
              onClick={requestCode}
              style={{ marginBottom: 14 }}
            >
              {authBusy ? "Generating..." : "Generate a new code"}
            </button>
            <div className="field-sm">
              <label>Choose a password (min. 8 characters)</label>
              <input type="password" required minLength={8} value={registerPassword} onChange={(e) => setRegisterPassword(e.target.value)} />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>{authBusy ? "Verifying..." : "Verify code & create account"}</button>
          </form>
        )}
      </div>
    </div>
  );
}

function DiscordLinkField({ initial }) {
  const [value, setValue] = useState(initial || "");
  const [status, setStatus] = useState(""); // "", "saving", "saved", "error"
  const [error, setError] = useState("");

  async function save() {
    setStatus("saving");
    setError("");
    try {
      const res = await fetch("/api/account/discord-id", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordUserId: value.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Couldn't save.");
        setStatus("error");
        return;
      }
      setStatus("saved");
    } catch {
      setStatus("error");
      setError("Network error.");
    }
  }

  return (
    <div className="app-list">
      <h4>Discord notifications</h4>
      <p className="auth-hint" style={{ marginTop: -2 }}>
        Add your Discord User ID to get DM'd when a session you signed up for starts, ends, gets cancelled, or
        rescheduled. In Discord: Settings → Advanced → enable Developer Mode, then right-click your own profile →
        Copy User ID.
      </p>
      <div style={{ display: "flex", gap: 8 }}>
        <input
          style={{ flex: 1 }}
          placeholder="e.g. 123456789012345678"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button className="btn btn-ghost btn-sm" onClick={save} disabled={status === "saving"}>
          {status === "saving" ? "Saving..." : "Save"}
        </button>
      </div>
      {status === "saved" && <p className="auth-hint" style={{ color: "var(--teal)" }}>Saved.</p>}
      {status === "error" && <div className="auth-error">{error}</div>}
    </div>
  );
}