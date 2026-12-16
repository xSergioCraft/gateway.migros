"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCountdown } from "./shared";
import SettingsModal from "./SettingsModal";
import { Icon, BrandMark } from "./HomeParts";
import { ProfileCard, StatusDot } from "./profile/ProfileCard";
import { ErrorBoundary } from "./ErrorBoundary";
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
  const [profileOpen, setProfileOpen] = useState(false);
  const [authTab, setAuthTab] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerStep, setRegisterStep] = useState(1);
  const [registerData, setRegisterData] = useState(null);
  const [registerPassword, setRegisterPassword] = useState("");

  const [maintenance, setMaintenance] = useState(null);

  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState("profile");
  const [saveState, setSaveState] = useState(""); // "", "saving", "saved", "error"
  const [loadFailed, setLoadFailed] = useState(false); // /api/auth/me could not be reached after retries

  // GET with a couple of retries: a cold server or a slow Roblox answer must
  // not make the site think you're logged out. Returns parsed JSON or null.
  async function getJsonWithRetry(url, tries = 3) {
    for (let i = 0; i < tries; i++) {
      try {
        const res = await fetch(url);
        if (res.ok) return await res.json();
        // 4xx (other than a temporary 503/429) won't change by retrying
        if (res.status !== 503 && res.status !== 429 && res.status < 500) {
          try { return await res.json(); } catch { return null; }
        }
      } catch {
        /* network blip: retry */
      }
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 700 * (i + 1)));
    }
    return null;
  }

  // `silent` refreshes the data without flashing the header's loading state.
  // If the server can't be reached, whatever we already knew is kept.
  const fetchMe = useCallback(async (silent = false) => {
    if (silent !== true) setAuthLoading(true);
    try {
      const data = await getJsonWithRetry("/api/auth/me");
      if (!data) {
        setLoadFailed(true);
        return null;
      }
      setLoadFailed(false);
      setAuthUser(data.user);
      if (data.user) setSettings(normalizeSettings(data.user.settings));
      if (data.user) {
        const sData = await getJsonWithRetry("/api/staff/me", 4);
        // null = couldn't tell (keep the previous value); {staff: null} = truly no access
        if (sData) setStaff(sData.staff ?? null);
      } else {
        setStaff(null);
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

  // Heartbeat: keeps "Online" honest. No ping for ~6 minutes = shown offline.
  useEffect(() => {
    if (!authUser) return;
    const ping = () => {
      if (document.visibilityState === "visible") fetch("/api/account/presence", { method: "POST" }).catch(() => {});
    };
    const id = setInterval(ping, 120000);
    document.addEventListener("visibilitychange", ping);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [authUser?.robloxId]); // eslint-disable-line react-hooks/exhaustive-deps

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

  function openSettings(tab = "profile") {
    setProfileOpen(false);
    setSettingsTab(typeof tab === "string" ? tab : "profile");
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
    setRegisterPassword("");
    setRegisterUsername("");
    setLoginForm({ username: "", password: "" });
  }

  // After signing in, re-run the server-side permission check of the page the
  // user is on (e.g. /staff was showing "sign in required").
  async function afterAuthChange() {
    const user = await fetchMe();
    setProfileOpen(false);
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
      await afterAuthChange();
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRegisterStart(e) {
    e.preventDefault();
    await requestCode("classic");
  }

  async function requestCode(style) {
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth/register/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: registerUsername, style }),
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

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    setStaff(null);
    setProfileOpen(false);
    setSettingsOpen(false);
    setSettings(DEFAULT_SETTINGS);
    if (PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
      router.replace("/");
    } else {
      router.refresh();
    }
  }

  const hasAnyLoaPermission = (staff?.permissions || []).some((p) => p.startsWith("loa."));
  const navClass = (href) => "btn btn-ghost btn-sm" + (pathname === href ? " nav-active" : "");

  const value = { authUser, authLoading, staff, maintenance, fetchMe, openProfile, settings, updateSettings, openSettings };

  // The home page ("/") has its own orange header and footer; every other page keeps the gateway top bar.
  const isHome = pathname === "/";

  // Same sign-in / account panel for both headers.
  const profilePanel = profileOpen ? (
    <ProfilePanel
      authUser={authUser}
      authTab={authTab}
      setAuthTab={setAuthTab}
      authBusy={authBusy}
      authError={authError}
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
      closePanel={() => setProfileOpen(false)}
    />
  ) : null;

  return (
    <SiteContext.Provider value={value}>
      {isHome ? (
        <HomeTopbar
          authUser={authUser}
          authLoading={authLoading}
          staff={staff}
          hasAnyLoaPermission={hasAnyLoaPermission}
          onToggleProfile={() => setProfileOpen((v) => !v)}
          onSignIn={openProfile}
          profilePanel={profilePanel}
        />
      ) : (
      <div className="topbar">
        <Link href="/" className="brand" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="brand-mark">M</div>
          <div>
            <div className="brand-name">Migros Corporation</div>
            <div className="brand-sub">Gateway</div>
          </div>
        </Link>
        <div className="topbar-right">
          <Link href="/careers" className={navClass("/careers")}>Careers</Link>
          <Link href="/schedule" className={navClass("/schedule")}>Schedule</Link>
          {hasAnyLoaPermission && <Link href="/loa" className={navClass("/loa")}>LOA</Link>}
          {staff && <Link href="/staff" className={navClass("/staff")}>Staff panel</Link>}
          <span>{authLoading ? "..." : authUser ? "@" + authUser.username : "Not signed in"}</span>
          <span className="pf-nav-avatar">
            <button className="profile-btn" onClick={() => setProfileOpen((v) => !v)}>
              {authUser?.avatarUrl ? <img src={authUser.avatarUrl} alt="" /> : <span>👤</span>}
            </button>
            {authUser?.card?.presence && <StatusDot presence={authUser.card.presence} />}
          </span>
          {profilePanel}
        </div>
      </div>
      )}

      {loadFailed && !authUser && (
        <div className="pf-notice" style={{ margin: "10px 16px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }} role="alert">
          <span>We couldn't load your account (the server didn't answer). If you were logged in, nothing was lost.</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => fetchMe()}>Try again</button>
          <a className="btn btn-ghost btn-sm" href="/api/account/diagnostics" target="_blank" rel="noreferrer">Run diagnostics</a>
        </div>
      )}

      {settingsOpen && authUser && (
        <ErrorBoundary onClose={() => setSettingsOpen(false)}>
        <SettingsModal
          key={settingsTab}
          initialTab={settingsTab}
          onProfileSaved={() => fetchMe(true)}
          settings={settings}
          updateSettings={updateSettings}
          saveState={saveState}
          authUser={authUser}
          onClose={() => setSettingsOpen(false)}
        />
        </ErrorBoundary>
      )}

      {maintenance?.active && !staff ? (
        <MaintenanceOverlay message={maintenance.message} countdownTo={maintenance.countdownTo} />
      ) : (
        children
      )}

      {!isHome && (
        <footer>
          Migros Corporation is a Roblox Shopping Community and is not affiliated with, endorsed by, or connected to Migros Corporation SA or any real retail company.
        </footer>
      )}

      {/* Full-screen overlays that must survive the maintenance swap above (the loading screen). */}
      {overlay}
    </SiteContext.Provider>
  );
}

// Orange header used only on the home page. Same account panel and permissions as the gateway top bar.
function HomeTopbar({ authUser, authLoading, staff, hasAnyLoaPermission, onToggleProfile, onSignIn, profilePanel }) {
  const [menuOpen, setMenuOpen] = useState(false);

  const links = [
    { href: "/", label: "Home", current: true },
    { href: "/schedule", label: "Sessions" },
    { href: "/#departments", label: "Departments" },
    { href: "/careers", label: "Careers" },
    ...(hasAnyLoaPermission ? [{ href: "/loa", label: "LOA" }] : []),
    ...(staff ? [{ href: "/staff", label: "Staff panel" }] : []),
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
              <span className="pf-nav-avatar">
                <button type="button" className="mh-avatar" onClick={onToggleProfile} aria-label="Open your account">
                  {authUser.avatarUrl ? <img src={authUser.avatarUrl} alt="" /> : <Icon name="user" />}
                </button>
                {authUser.card?.presence && <StatusDot presence={authUser.card.presence} />}
              </span>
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
  loginForm, setLoginForm, handleLogin,
  registerUsername, setRegisterUsername, registerStep, registerData,
  registerPassword, setRegisterPassword, handleRegisterStart, handleRegisterComplete,
  requestCode, handleLogout, resetAuthFlow, openSettings, closePanel,
}) {
  if (authUser) {
    return (
      <div className="profile-panel">
        <div className="panel-head has-close">
          <h3>Your account</h3>
          <button type="button" className="panel-close" onClick={closePanel} aria-label="Close">×</button>
        </div>
        <div className="panel-body">
          {authUser.profileMod?.hidden && (
            <div className="pf-notice">Staff hid your profile from other members.</div>
          )}
          {authUser.profileMod?.lockedFields?.length > 0 && (
            <div className="pf-notice">Staff restricted editing of parts of your profile.</div>
          )}
          {authUser.card ? (
            <div className="pf-panel-card">
              <ProfileCard card={authUser.card} variant="compact" />
            </div>
          ) : (
            <div className="identity-card">
              {authUser.avatarUrl ? <img className="identity-avatar" src={authUser.avatarUrl} alt="" /> : null}
              <div><div className="identity-name">@{authUser.username}</div><span className="identity-role">{authUser.role}</span></div>
            </div>
          )}
          <div className="identity-meta" style={{ marginBottom: 4 }}>Roblox ID: {authUser.robloxId}</div>
          <div className="pf-panel-actions">
            <Link href={"/profile/" + encodeURIComponent(authUser.username)} className="btn btn-ghost btn-sm" onClick={closePanel}>View profile</Link>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openSettings("profile")}>Edit profile</button>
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

          <button className="btn btn-amber btn-block btn-sm" style={{ marginTop: 16 }} onClick={() => openSettings("profile")}>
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
      <div className="panel-head has-close">
        <h3>Sign in to Migros Corporation</h3>
        <button type="button" className="panel-close" onClick={closePanel} aria-label="Close">×</button>
      </div>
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
            <p className="auth-hint">We'll look up this Roblox account and ask you to confirm ownership before you set a password.</p>
            <div className="field-sm">
              <label>Roblox username</label>
              <input type="text" required value={registerUsername} onChange={(e) => setRegisterUsername(e.target.value)} />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>{authBusy ? "Looking up..." : "Continue"}</button>
          </form>
        ) : (
          <form onSubmit={handleRegisterComplete}>
            <p className="auth-hint">
              Paste this code anywhere in your Roblox profile "About" / bio, save it on Roblox, then set your password below and submit.
            </p>
            <div className="code-box">{registerData?.code}</div>
            <p className="auth-hint" style={{ marginTop: -4 }}>
              If Roblox flags or strips this when you save your bio, try a different style below — no need to
              start over.
            </p>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
              <button type="button" className="btn btn-ghost btn-sm" disabled={authBusy} onClick={() => requestCode("classic")}>Classic</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={authBusy} onClick={() => requestCode("words")}>Word-style</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={authBusy} onClick={() => requestCode("sentence")}>Sentence-style</button>
              <button type="button" className="btn btn-ghost btn-sm" disabled={authBusy} onClick={() => requestCode("emoji")}>With emoji</button>
            </div>
            <div className="field-sm">
              <label>Choose a password (min. 8 characters)</label>
              <input type="password" required minLength={8} value={registerPassword} onChange={(e) => setRegisterPassword(e.target.value)} />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>{authBusy ? "Verifying..." : "Verify bio & create account"}</button>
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
