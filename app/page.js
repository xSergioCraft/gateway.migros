"use client";

import { useEffect, useState, Fragment } from "react";
import { LOA_INTRO, LOA_REQUIREMENTS } from "@/lib/loaPolicy";

function sentenceCount(txt) {
  return (txt.match(/[.!?]+(\s|$)/g) || []).length;
}

function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

// Groups a posting's questions into pages. If the questions carry an explicit
// `page` number (set manually, or imported from a Google Form), that grouping
// is respected exactly - including preserving the original page count. Older
// postings created before this existed have no `page` field, so they fall
// back to the previous behavior of pairing questions two-by-two.
function questionsToPages(questions) {
  if (!questions || questions.length === 0) return [];
  const hasPages = questions.some((q) => q.page != null);
  if (!hasPages) return chunk(questions, 2);
  const maxPage = Math.max(...questions.map((q) => q.page || 1));
  const pages = [];
  for (let p = 1; p <= maxPage; p++) {
    pages.push(questions.filter((q) => (q.page || 1) === p));
  }
  return pages.filter((p) => p.length > 0);
}

export default function Page() {
  const [view, setView] = useState("landing"); // landing | apply | staff | sessions
  const [postings, setPostings] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState(null);
  const [posting, setPosting] = useState(null);
  const [blacklisted, setBlacklisted] = useState(false);
  const [section, setSection] = useState(0);
  const [answers, setAnswers] = useState({});
  const [sessions, setSessions] = useState([]);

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

  useEffect(() => {
    fetchMe();
    fetchPostings();
    fetchSessions();
    fetchMaintenance();
    const id = setInterval(fetchMaintenance, 30000); // re-check periodically in case staff flips it while someone's browsing
    return () => clearInterval(id);
  }, []);

  async function fetchMaintenance() {
    const res = await fetch("/api/maintenance");
    const data = await res.json();
    setMaintenance(data);
  }

  async function fetchSessions() {
    const res = await fetch("/api/sessions");
    const data = await res.json();
    setSessions(data.sessions || []);
  }

  async function toggleRsvp(id) {
    const res = await fetch(`/api/sessions/${id}`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Couldn't update your notification signup.");
      return;
    }
    await fetchSessions();
  }

  async function fetchMe() {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setAuthUser(data.user);
      if (data.user) {
        const sRes = await fetch("/api/staff/me");
        const sData = await sRes.json();
        setStaff(sData.staff);
      } else {
        setStaff(null);
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function fetchPostings() {
    const res = await fetch("/api/postings");
    const data = await res.json();
    setPostings(data.postings || []);
  }

  async function openApply(slug) {
    const res = await fetch(`/api/postings/${slug}`);
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "This posting is no longer available.");
      return;
    }
    setPosting(data.posting);
    setBlacklisted(!!data.blacklisted);
    setSelectedSlug(slug);
    setSection(0);
    setAnswers({});
    setView("apply");
  }

  function resetAuthFlow() {
    setAuthError("");
    setRegisterStep(1);
    setRegisterData(null);
    setRegisterPassword("");
    setRegisterUsername("");
    setLoginForm({ username: "", password: "" });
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
      await fetchMe();
      setProfileOpen(false);
      resetAuthFlow();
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
      await fetchMe();
      setProfileOpen(false);
      resetAuthFlow();
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setAuthUser(null);
    setStaff(null);
    if (view === "staff") setView("landing");
  }

  async function submitApplication() {
    const res = await fetch("/api/application", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobSlug: selectedSlug, answers }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Could not submit your application.");
      return;
    }
    const totalSections = questionsToPages(posting.questions || []).length;
    setSection(totalSections + 1);
    await fetchMe();
  }

  const hasAnyLoaPermission = (staff?.permissions || []).some((p) => p.startsWith("loa."));

  return (
    <>
      <div className="topbar">
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <div className="brand-name">Migros Corporation</div>
            <div className="brand-sub">Gateway</div>
          </div>
        </div>
        <div className="topbar-right">
          <button className="btn btn-ghost btn-sm" onClick={() => setView("sessions")}>
            Schedule
          </button>
          {hasAnyLoaPermission && (
            <button className="btn btn-ghost btn-sm" onClick={() => setView("loa")}>
              LOA
            </button>
          )}
          {staff && (
            <button className="btn btn-ghost btn-sm" onClick={() => setView("staff")}>
              Staff panel
            </button>
          )}
          <span>{authLoading ? "..." : authUser ? "@" + authUser.username : "Not signed in"}</span>
          <button className="profile-btn" onClick={() => setProfileOpen((v) => !v)}>
            {authUser?.avatarUrl ? <img src={authUser.avatarUrl} alt="" /> : <span>👤</span>}
          </button>
          {profileOpen && (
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
            />
          )}
        </div>
      </div>

      {maintenance?.active && !staff ? (
        <MaintenanceOverlay message={maintenance.message} countdownTo={maintenance.countdownTo} />
      ) : (
        <>
          {view === "landing" && <Landing postings={postings} onApply={openApply} />}

      {view === "apply" && posting && (
        <Apply
          posting={posting}
          blacklisted={blacklisted}
          section={section}
          setSection={setSection}
          answers={answers}
          setAnswers={setAnswers}
          authUser={authUser}
          openProfile={() => { setProfileOpen(true); setAuthTab("login"); }}
          onBack={() => setView("landing")}
          onSubmit={submitApplication}
        />
      )}

      {view === "sessions" && (
        <SessionsBoard
          sessions={sessions}
          authUser={authUser}
          onToggleRsvp={toggleRsvp}
          openProfile={() => { setProfileOpen(true); setAuthTab("login"); }}
          onBack={() => setView("landing")}
        />
      )}

      {view === "loa" && hasAnyLoaPermission && (
        <LoaPage
          authUser={authUser}
          staff={staff}
          openProfile={() => { setProfileOpen(true); setAuthTab("login"); }}
          onBack={() => setView("landing")}
          onSubmitted={fetchMe}
        />
      )}

      {view === "staff" && staff && (
        <StaffPanel staff={staff} onBack={() => setView("landing")} onPostingsChanged={fetchPostings} />
      )}
        </>
      )}

      <footer>
        Migros Corporation is a Roblox Shopping Community and is not affiliated with, endorsed by, or connected to Migros Corporation SA or any real retail company.
      </footer>
    </>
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


function Landing({ postings, onApply }) {
  return (
    <>
      <div className="hero">
        <div className="eyebrow"><span className="dot"></span>NOW HIRING</div>
        <h1>Want to join the Staff Team?</h1>
        <p>Explore careers across our fast-growing, highly organized, and forever-expanding retail community.</p>
      </div>
      <div className="listings">
        {postings.length === 0 && (
          <p style={{ textAlign: "center", color: "var(--muted)" }}>No open positions right now.</p>
        )}
        {postings.map((job) => (
          <JobCard key={job.slug} job={job} onApply={onApply} />
        ))}
      </div>
    </>
  );
}

function JobCard({ job, onApply }) {
  const isFutureScheduled = job.status === "scheduled" && job.scheduled_open_at && new Date(job.scheduled_open_at) > new Date();
  const countdown = useCountdown(isFutureScheduled ? job.scheduled_open_at : null);

  return (
    <div className="job-card">
      <div className="job-stub"></div>
      <div className="job-body">
        <div className="job-top">
          <div>
            <p className="job-title">{job.title}</p>
            <p className="job-dept">{job.dept}</p>
          </div>
          <span className={"status-pill " + (isFutureScheduled ? "job-scheduled" : "open")}>
            {isFutureScheduled ? "SCHEDULED" : "OPEN"}
          </span>
        </div>
        <p className="job-meta">{job.req_count} requirements</p>
        <div className="job-foot">
          <span className="job-req">Migros Corporation {job.dept} Department Applications</span>
          {isFutureScheduled ? (
            <div className="job-countdown-wrap">
              <span className="job-countdown-label">OPENS IN</span>
              <span className="job-countdown-value">{countdown}</span>
            </div>
          ) : (
            <button className="btn btn-amber" onClick={() => onApply(job.slug)}>View &amp; Apply</button>
          )}
        </div>
      </div>
    </div>
  );
}

function Apply({ posting, blacklisted, section, setSection, answers, setAnswers, authUser, openProfile, onBack, onSubmit }) {
  const sections = questionsToPages(posting.questions || []);
  const totalSections = sections.length;
  const pageImages = posting.page_images || {};

  return (
    <div className="apply-wrap">
      <div>
        <button className="back-link" onClick={onBack}>&larr; Back to careers</button>
        <h1 className="role-title">{posting.title}</h1>
        <div className="tag-row">
          <span className="tag">📍 <b>{posting.location}</b></span>
          <span className="tag">💰 <b>{posting.pay}</b></span>
          <span className="tag">🕓 <b>{posting.job_type}</b></span>
        </div>

        <div className="role-block">
          <h3>About the role</h3>
          <p>{posting.about}</p>
          <p className="signoff">{(posting.signoff || "").split("\n").map((l, i) => <span key={i}>{l}<br /></span>)}</p>
        </div>

        <div className="role-block">
          <h3>Activity requirements</h3>
          <p>{posting.activity}</p>
        </div>

        <div className="role-block">
          <h3>Key responsibilities</h3>
          <ul>{(posting.responsibilities || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>

        <div className="role-block">
          <h3>Requirements</h3>
          <ul>{(posting.requirements || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      </div>

      <div className="form-card">
        <div className="form-card-head">
          <h2>Apply for this position</h2>
          <p>Join our team and make an impact on the community.</p>
        </div>
        <div className="form-card-body">
          {blacklisted ? (
            <p className="auth-hint">You're not eligible to apply to this position right now.</p>
          ) : (
            <>
              {section === 0 && (
                <IdentityStep authUser={authUser} openProfile={openProfile} onContinue={() => setSection(1)} totalSections={totalSections} image={pageImages["0"]} />
              )}
              {section >= 1 && section <= totalSections && (
                <QuestionSection
                  section={section}
                  totalSections={totalSections}
                  questions={sections[section - 1]}
                  setSection={setSection}
                  answers={answers}
                  setAnswers={setAnswers}
                  onSubmit={onSubmit}
                  image={pageImages[String(section)]}
                />
              )}
              {section > totalSections && section !== 0 && <Confirm image={pageImages["final"]} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function PageImage({ src }) {
  if (!src) return null;
  return (
    <div style={{ margin: "-4px 0 18px", borderRadius: 10, overflow: "hidden" }}>
      <img src={src} alt="" style={{ width: "100%", maxHeight: 180, objectFit: "cover", display: "block" }} />
    </div>
  );
}

function IdentityStep({ authUser, openProfile, onContinue, totalSections, image }) {
  return (
    <>
      <PageImage src={image} />
      <div className="section-label">SECTION 0 OF {totalSections} · VERIFY IDENTITY</div>
      {authUser ? (
        <>
          <div className="identity-card">
            {authUser.avatarUrl && <img className="identity-avatar" src={authUser.avatarUrl} alt="" />}
            <div>
              <div className="identity-name">@{authUser.username}</div>
              <div className="identity-meta">Roblox ID: {authUser.robloxId}</div>
              <span className="identity-role">{authUser.role}</span>
            </div>
          </div>
          <div className="form-nav" style={{ justifyContent: "flex-end" }}>
            <button className="btn btn-primary" onClick={onContinue}>Start application &rarr;</button>
          </div>
        </>
      ) : (
        <>
          <p className="auth-hint">
            You need to sign in with your Migros Corporation account to apply. Your Roblox identity, group role, and application status are tied to that account.
          </p>
          <button className="btn btn-amber btn-block" onClick={openProfile}>Sign in or create an account</button>
        </>
      )}
    </>
  );
}

function QuestionSection({ section, totalSections, questions, setSection, answers, setAnswers, onSubmit, image }) {
  const dots = Array.from({ length: totalSections }, (_, i) => {
    const idx = i + 1;
    let cls = "step-dot";
    if (idx < section) cls += " done";
    else if (idx === section) cls += " current";
    return <div key={idx} className={cls}></div>;
  });

  function next() {
    const missing = questions.filter((q) => !(answers[q.id] || "").trim());
    if (missing.length) {
      alert("Please answer every question in this section before continuing.");
      return;
    }
    if (section === totalSections) onSubmit();
    else setSection(section + 1);
  }

  return (
    <>
      <PageImage src={image} />
      <div className="section-progress">{dots}</div>
      <div className="section-label">SECTION {section} OF {totalSections}</div>
      {questions.map((q) => {
        const val = answers[q.id] || "";
        const sc = sentenceCount(val);
        return (
          <div className="field" key={q.id}>
            <label>{q.label} <span className="req">*</span></label>
            <div className="hint">A minimum of 4 sentences is expected. Single-sentence answers will not be accepted.</div>
            <textarea
              placeholder="Your answer..."
              value={val}
              onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
            />
            <div className="count">{sc} sentence{sc === 1 ? "" : "s"} detected</div>
          </div>
        );
      })}
      <div className="form-nav">
        <button className="btn btn-ghost" onClick={() => setSection(Math.max(0, section - 1))}>&larr; Previous</button>
        <button className="btn btn-primary" onClick={next}>
          {section === totalSections ? "Submit application" : "Next"} &rarr;
        </button>
      </div>
    </>
  );
}

function Confirm({ image }) {
  return (
    <div className="confirm-box">
      <PageImage src={image} />
      <div className="stamp">✓</div>
      <h3>Application submitted</h3>
      <p>Your responses have been saved to your Migros Corporation personnel file.<br />
      Results are posted in #careers once every application has been reviewed.</p>
    </div>
  );
}


function ProfilePanel({
  authUser, authTab, setAuthTab, authBusy, authError,
  loginForm, setLoginForm, handleLogin,
  registerUsername, setRegisterUsername, registerStep, registerData,
  registerPassword, setRegisterPassword, handleRegisterStart, handleRegisterComplete,
  requestCode, handleLogout, resetAuthFlow,
}) {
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

          <button className="btn btn-ghost btn-block btn-sm" style={{ marginTop: 16 }} onClick={handleLogout}>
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

/* =========================== STAFF PANEL =========================== */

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


function StaffPanel({ staff, onBack, onPostingsChanged }) {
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
    { key: "maintenance", label: "Maintenance", visible: has("maintenance.manage") },
    { key: "accounts", label: "Accounts", visible: has("accounts.reset_verification") },
    { key: "logs", label: "Logs", visible: has("logs.view") },
  ];
  const visibleTabs = TABS.filter((t) => t.visible);
  const [tab, setTab] = useState(visibleTabs[0]?.key || "applications");

  return (
    <div className="staff-wrap">
      <button className="back-link" onClick={onBack}>&larr; Back to careers</button>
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
          {tab === "maintenance" && has("maintenance.manage") && <MaintenanceTab />}
          {tab === "accounts" && has("accounts.reset_verification") && <AccountsTab />}
          {tab === "logs" && has("logs.view") && <LogsTab />}
        </>
      )}
    </div>
  );
}

function ApplicationsTab() {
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
                          <div className="answer-q">{qid}</div>
                          <div className="answer-v">{val}</div>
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

function LoaTab({ canDecide, canDelete }) {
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

function PostingsTab({ onPostingsChanged }) {
  const [postings, setPostings] = useState(null);
  const [canCreate, setCanCreate] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [scheduleFor, setScheduleFor] = useState({}); // slug -> datetime string
  const [editingSlug, setEditingSlug] = useState(null);

  useEffect(() => { load(); }, []);

  async function load() {
    const res = await fetch("/api/staff/postings");
    const data = await res.json();
    setPostings(data.postings || []);
    setCanCreate(data.canCreate !== false);
  }

  async function act(slug, action, scheduledOpenAt) {
    const res = await fetch(`/api/staff/postings/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, scheduledOpenAt }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't update this form: " + (data.error || "unknown error"));
      return;
    }
    await load();
    onPostingsChanged?.();
  }

  async function handleCreate(payload) {
    const res = await fetch("/api/staff/postings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't create the form: " + (data.error || "unknown error"));
      return;
    }
    setShowForm(false);
    await load();
    onPostingsChanged?.();
  }

  async function handleUpdate(slug, payload) {
    const res = await fetch(`/api/staff/postings/${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't save changes: " + (data.error || "unknown error"));
      return;
    }
    setEditingSlug(null);
    await load();
    onPostingsChanged?.();
  }

  if (postings === null) return <p className="auth-hint">Loading...</p>;

  const editingPosting = postings.find((p) => p.slug === editingSlug);

  return (
    <div>
      {canCreate ? (
        <div className="staff-actions" style={{ marginBottom: 16 }}>
          <button className="btn btn-amber btn-sm" onClick={() => { setShowForm((v) => !v); setEditingSlug(null); }}>
            {showForm ? "Cancel" : "+ New form"}
          </button>
        </div>
      ) : (
        <p className="auth-hint" style={{ marginBottom: 16 }}>
          You have access to specific form(s) below, but not permission to create new ones.
        </p>
      )}

      {showForm && canCreate && <PostingForm onSubmit={handleCreate} submitLabel="Create form" />}

      {editingPosting && (
        <div style={{ marginBottom: 20 }}>
          <div className="section-label">EDITING · {editingPosting.title}</div>
          <PostingForm
            initial={editingPosting}
            onSubmit={(payload) => handleUpdate(editingPosting.slug, payload)}
            submitLabel="Save changes"
            onCancel={() => setEditingSlug(null)}
          />
        </div>
      )}

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead>
            <tr><th>Title</th><th>Slug</th><th>Status</th><th>Scheduled for</th><th></th></tr>
          </thead>
          <tbody>
            {postings.map((p) => (
              <tr key={p.slug}>
                <td>{p.title}</td>
                <td className="mono">{p.slug}</td>
                <td><span className={"status-chip " + p.status}>{p.status}</span></td>
                <td>{p.scheduled_open_at ? new Date(p.scheduled_open_at).toLocaleString() : "—"}</td>
                <td>
                  <div className="staff-actions">
                    <button className="btn btn-ghost btn-sm" onClick={() => { setEditingSlug(p.slug); setShowForm(false); }}>
                      Edit
                    </button>
                    {p.status !== "open" && (
                      <button className="btn btn-primary btn-sm" onClick={() => act(p.slug, "open")}>Open</button>
                    )}
                    {p.status !== "closed" && (
                      <button className="btn btn-ghost btn-sm" onClick={() => act(p.slug, "close")}>Close</button>
                    )}
                    <input
                      type="datetime-local"
                      className="mini-datetime"
                      value={scheduleFor[p.slug] || ""}
                      onChange={(e) => setScheduleFor({ ...scheduleFor, [p.slug]: e.target.value })}
                    />
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={!scheduleFor[p.slug]}
                      onClick={() => act(p.slug, "schedule", new Date(scheduleFor[p.slug]).toISOString())}
                    >
                      Schedule
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const IMPORT_STEPS = [
  { key: "connecting", label: "Connecting to Google Forms" },
  { key: "parsing", label: "Reading questions" },
  { key: "grouping", label: "Grouping into pages" },
  { key: "scanning", label: "Scanning for images" },
];

function questionsToText(questions) {
  const pages = questionsToPages(questions || []);
  return pages.map((page) => page.map((q) => q.label).join("\n")).join("\n\n");
}

function PostingForm({ initial, onSubmit, submitLabel, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || "",
    dept: initial?.dept || "",
    location: initial?.location || "Migros Corporation Stores",
    pay: initial?.pay || "Not Paid",
    jobType: initial?.job_type || "Full time",
    about: initial?.about || "",
    signoff: initial?.signoff || "",
    activity: initial?.activity || "",
    responsibilitiesText: (initial?.responsibilities || []).join("\n"),
    requirementsText: (initial?.requirements || []).join("\n"),
    questionsText: questionsToText(initial?.questions),
    status: initial?.status === "open" ? "open" : "draft",
  });

  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importStep, setImportStep] = useState(null); // null | one of IMPORT_STEPS keys | "error" | "done"
  const [importError, setImportError] = useState("");
  const [importResult, setImportResult] = useState(null);
  const [excluded, setExcluded] = useState(new Set());
  const [imageAssignments, setImageAssignments] = useState({}); // imageUrl -> pageKey ("0", "1".."N", "final")
  const [pageImages, setPageImages] = useState(initial?.page_images || {}); // pageKey -> imageUrl, applied to the posting on submit

  async function runImport() {
    setImportError("");
    setImportResult(null);
    setExcluded(new Set());


    setImportStep("connecting");
    let res;
    try {
      res = await fetch("/api/staff/postings/import-google-form", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: importUrl }),
      });
    } catch {
      setImportError("Network error reaching the server.");
      setImportStep("error");
      return;
    }
    await sleep(500);

    setImportStep("parsing");
    const data = await res.json();
    await sleep(400);

    if (!res.ok) {
      setImportError(data.error || "Import failed.");
      setImportStep("error");
      return;
    }

    setImportStep("grouping");
    await sleep(400);

    setImportStep("scanning");
    await sleep(400);

    setImportResult(data);
    setImportStep("done");
    if (data.title) setForm((f) => ({ ...f, title: f.title || data.title }));
  }

  function applyImportedQuestions() {
    if (!importResult) return;
    const text = importResult.pages
      .map((page) => page.filter((q) => !excluded.has(q.id)).map((q) => q.label).join("\n"))
      .filter(Boolean)
      .join("\n\n");
    setForm((f) => ({ ...f, questionsText: text }));

    // Merge any image-to-page assignments the staff member picked.
    setPageImages((prev) => {
      const next = { ...prev };
      for (const [url, pageKey] of Object.entries(imageAssignments)) {
        if (pageKey && pageKey !== "none") next[pageKey] = url;
      }
      return next;
    });

    setShowImport(false);
  }

  function toggleExcluded(id) {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  function setPageImage(pageKey, url) {
    setPageImages((prev) => {
      const next = { ...prev };
      if (url) next[pageKey] = url; else delete next[pageKey];
      return next;
    });
  }

  function submit(e) {
    e.preventDefault();
    const responsibilities = form.responsibilitiesText.split("\n").map((s) => s.trim()).filter(Boolean);
    const requirements = form.requirementsText.split("\n").map((s) => s.trim()).filter(Boolean);
    const questions = form.questionsText
      .split(/\n\s*\n/) // blank line = new page
      .map((page) => page.split("\n").map((s) => s.trim()).filter(Boolean))
      .filter((page) => page.length > 0)
      .flatMap((pageQuestions, pageIndex) =>
        pageQuestions.map((label, i) => ({
          id: "q" + (pageIndex + 1) + "_" + (i + 1),
          label,
          page: pageIndex + 1,
        }))
      );

    onSubmit({
      title: form.title, dept: form.dept, location: form.location, pay: form.pay, jobType: form.jobType,
      about: form.about, signoff: form.signoff, activity: form.activity,
      responsibilities, requirements, questions, status: form.status,
      pageImages,
    });
  }

  return (
    <form className="posting-form" onSubmit={submit}>
      <div className="posting-grid">
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm"><label>Department</label><input value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })} /></div>
        <div className="field-sm"><label>Location</label><input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
        <div className="field-sm"><label>Pay</label><input value={form.pay} onChange={(e) => setForm({ ...form, pay: e.target.value })} /></div>
        <div className="field-sm"><label>Type</label><input value={form.jobType} onChange={(e) => setForm({ ...form, jobType: e.target.value })} /></div>
        <div className="field-sm">
          <label>Initial status</label>
          <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="draft">Draft</option>
            <option value="open">Open now</option>
          </select>
        </div>
      </div>
      <div className="field-sm"><label>About the role</label><textarea value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} /></div>
      <div className="field-sm"><label>Signoff (one line per director)</label><textarea value={form.signoff} onChange={(e) => setForm({ ...form, signoff: e.target.value })} /></div>
      <div className="field-sm"><label>Activity requirements</label><input value={form.activity} onChange={(e) => setForm({ ...form, activity: e.target.value })} /></div>
      <div className="field-sm"><label>Responsibilities (one per line)</label><textarea value={form.responsibilitiesText} onChange={(e) => setForm({ ...form, responsibilitiesText: e.target.value })} /></div>
      <div className="field-sm"><label>Requirements (one per line)</label><textarea value={form.requirementsText} onChange={(e) => setForm({ ...form, requirementsText: e.target.value })} /></div>
      <div className="field-sm">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
          <label style={{ marginBottom: 0 }}>Application questions (one per line — leave a blank line between pages)</label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowImport((v) => !v)}>
            {showImport ? "Close" : "Import from Google Form"}
          </button>
        </div>

        {showImport && (
          <div className="posting-form" style={{ marginBottom: 14 }}>
            <div className="field-sm">
              <label>Google Form URL (must be shared as "Anyone with the link")</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  style={{ flex: 1 }}
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder="https://docs.google.com/forms/d/e/.../viewform"
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={runImport} disabled={!importUrl || (importStep && importStep !== "done" && importStep !== "error")}>
                  Import
                </button>
              </div>
            </div>

            {importStep && importStep !== "error" && (
              <div style={{ margin: "14px 0" }}>
                {IMPORT_STEPS.map((s, i) => {
                  const currentIndex = IMPORT_STEPS.findIndex((x) => x.key === importStep);
                  const state = importStep === "done" || i < currentIndex ? "done" : i === currentIndex ? "current" : "";
                  return (
                    <div key={s.key} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                      <div className={"step-dot " + state} style={{ flex: "0 0 24px", height: 5 }}></div>
                      <span style={{ fontSize: 12.5, color: state === "" ? "var(--muted)" : "var(--ink)" }}>{s.label}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {importStep === "error" && <div className="auth-error">{importError}</div>}

            {importStep === "done" && importResult && (
              <div style={{ marginTop: 14 }}>
                <p className="auth-hint">
                  Found {importResult.questionCount} question(s) across {importResult.pages.length} page(s).
                  Uncheck anything you don't want to bring over, then apply.
                </p>
                {importResult.pages.map((page, pi) => (
                  <div key={pi} style={{ marginBottom: 12 }}>
                    <div className="section-label">PAGE {pi + 1}</div>
                    {page.map((q) => (
                      <label key={q.id} style={{ display: "flex", gap: 8, fontSize: 13.5, marginBottom: 6, alignItems: "flex-start" }}>
                        <input
                          type="checkbox"
                          checked={!excluded.has(q.id)}
                          onChange={() => toggleExcluded(q.id)}
                          style={{ marginTop: 3 }}
                        />
                        <span>{q.label}</span>
                      </label>
                    ))}
                  </div>
                ))}

                {importResult.images?.length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div className="section-label">
                      FOUND {importResult.images.length} IMAGE(S) — ASSIGN TO A PAGE OR SKIP
                    </div>
                    {importResult.images.map((url, i) => (
                      <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                        <img src={url} alt="" style={{ width: 56, height: 40, objectFit: "cover", borderRadius: 6, border: "1px solid var(--line)" }} />
                        <select
                          value={imageAssignments[url] || "none"}
                          onChange={(e) => setImageAssignments((prev) => ({ ...prev, [url]: e.target.value }))}
                        >
                          <option value="none">Don't use</option>
                          <option value="0">Intro page</option>
                          {importResult.pages.map((_, pi) => (
                            <option key={pi} value={String(pi + 1)}>Page {pi + 1}</option>
                          ))}
                          <option value="final">Final / confirmation page</option>
                        </select>
                      </div>
                    ))}
                  </div>
                )}

                <button type="button" className="btn btn-amber btn-sm" onClick={applyImportedQuestions}>
                  Apply to this form
                </button>
              </div>
            )}
          </div>
        )}

        <textarea
          value={form.questionsText}
          onChange={(e) => setForm({ ...form, questionsText: e.target.value })}
          placeholder={"Why would you like to apply?\nWhat experience do you have?\n\nWhat skills do you bring?"}
          rows={6}
        />
      </div>

      <div className="field-sm">
        <label>Page images (optional — shown while the applicant fills that page)</label>
        <div className="hint">Paste an image URL for any page you want illustrated. Leave blank to skip.</div>
        {(() => {
          const pageCount = form.questionsText
            .split(/\n\s*\n/)
            .map((p) => p.split("\n").map((s) => s.trim()).filter(Boolean))
            .filter((p) => p.length > 0).length;
          const pageOptions = [
            { key: "0", label: "Intro page" },
            ...Array.from({ length: pageCount }, (_, i) => ({ key: String(i + 1), label: `Page ${i + 1}` })),
            { key: "final", label: "Final / confirmation page" },
          ];
          return pageOptions.map((opt) => (
            <div key={opt.key} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
              <span style={{ width: 130, fontSize: 12.5, color: "var(--muted)", flexShrink: 0 }}>{opt.label}</span>
              <input
                style={{ flex: 1 }}
                placeholder="https://..."
                value={pageImages[opt.key] || ""}
                onChange={(e) => setPageImage(opt.key, e.target.value)}
              />
            </div>
          ));
        })()}
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn-primary">{submitLabel || "Create form"}</button>
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        )}
      </div>
    </form>
  );
}

function useCountdown(targetIso) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!targetIso) { setText(""); return; }
    function tick() {
      const diff = new Date(targetIso).getTime() - Date.now();
      if (diff <= 0) { setText("00:00:00"); return; }
      const totalSeconds = Math.floor(diff / 1000);
      const days = Math.floor(totalSeconds / 86400);
      const hours = Math.floor((totalSeconds % 86400) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      const pad = (n) => String(n).padStart(2, "0");
      setText((days > 0 ? days + "d " : "") + `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`);
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);
  return text;
}

function toLocalDatetimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function MaintenanceTab() {
  const [settings, setSettings] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ scheduledStart: "", scheduledEnd: "", message: "" });
  const countdown = useCountdown(settings?.scheduled_end);

  useEffect(() => { load(); }, []);

  async function load() {
    const res = await fetch("/api/staff/maintenance");
    const data = await res.json();
    setSettings(data.settings);
    setForm({
      scheduledStart: toLocalDatetimeInput(data.settings?.scheduled_start),
      scheduledEnd: toLocalDatetimeInput(data.settings?.scheduled_end),
      message: data.settings?.message || "",
    });
  }

  async function save(partial) {
    setSaving(true);
    try {
      const res = await fetch("/api/staff/maintenance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(partial),
      });
      const data = await res.json();
      if (!res.ok) { alert(data.error || "Couldn't save."); return; }
      setSettings(data.settings);
      setForm({
        scheduledStart: toLocalDatetimeInput(data.settings?.scheduled_start),
        scheduledEnd: toLocalDatetimeInput(data.settings?.scheduled_end),
        message: data.settings?.message || "",
      });
    } finally {
      setSaving(false);
    }
  }

  function saveSchedule() {
    // datetime-local values (e.g. "2026-08-01T15:00") have no timezone info,
    // so `new Date(...)` correctly interprets them as the browser's local
    // time before converting to the UTC instant that actually gets stored.
    save({
      scheduledStart: form.scheduledStart ? new Date(form.scheduledStart).toISOString() : null,
      scheduledEnd: form.scheduledEnd ? new Date(form.scheduledEnd).toISOString() : null,
      message: form.message,
    });
  }

  if (!settings) return <p className="auth-hint">Loading...</p>;

  const isActive = settings.enabled || (settings.scheduled_start && new Date(settings.scheduled_start) <= new Date());

  return (
    <div className="posting-form">
      <div className={"eligibility " + (isActive ? "pending" : "ok")} style={{ marginBottom: 18 }}>
        {isActive ? "⚠ Maintenance is currently ON — the site is showing the overlay to visitors." : "✓ Site is live — maintenance is off."}
      </div>

      {settings.scheduled_end && (
        <p className="auth-hint">Countdown to auto-off shown to visitors right now: <b className="mono">{countdown}</b></p>
      )}

      <div className="field-sm" style={{ marginBottom: 18 }}>
        <label>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => save({ enabled: e.target.checked })}
            disabled={saving}
            style={{ marginRight: 8 }}
          />
          Turn maintenance ON right now
        </label>
      </div>

      <div className="posting-grid">
        <div className="field-sm">
          <label>Schedule start (optional)</label>
          <input
            type="datetime-local"
            value={form.scheduledStart}
            onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })}
          />
        </div>
        <div className="field-sm">
          <label>Schedule auto-off (optional)</label>
          <input
            type="datetime-local"
            value={form.scheduledEnd}
            onChange={(e) => setForm({ ...form, scheduledEnd: e.target.value })}
          />
        </div>
      </div>

      <div className="field-sm">
        <label>Message shown to visitors</label>
        <textarea
          value={form.message}
          rows={3}
          onChange={(e) => setForm({ ...form, message: e.target.value })}
        />
      </div>

      <button className="btn btn-primary btn-sm" onClick={saveSchedule} disabled={saving}>
        {saving ? "Saving..." : "Save schedule & message"}
      </button>

      <p className="auth-hint" style={{ marginTop: 12 }}>
        Times above are shown and entered in <b>your browser's local time</b> — they're converted automatically
        under the hood. Staff members are never blocked by the overlay, so you can always get back in to turn
        this off.
      </p>
    </div>
  );
}


function WhitelistTab() {
  const [entries, setEntries] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [forms, setForms] = useState([]);
  const [form, setForm] = useState({ matchType: "role", matchValue: "", permissions: new Set() });

  useEffect(() => { load(); }, []);

  async function load() {
    const [whitelistRes, formsRes] = await Promise.all([
      fetch("/api/staff/whitelist"),
      fetch("/api/staff/forms-list"),
    ]);
    const whitelistData = await whitelistRes.json();
    const formsData = await formsRes.json();
    setEntries(whitelistData.whitelist || []);
    setCatalog(whitelistData.catalog || []);
    setForms(formsData.forms || []);
  }

  function togglePerm(key) {
    setForm((f) => {
      const next = new Set(f.permissions);
      if (next.has(key)) next.delete(key); else next.add(key);
      return { ...f, permissions: next };
    });
  }

  async function add(e) {
    e.preventDefault();
    const res = await fetch("/api/staff/whitelist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ matchType: form.matchType, matchValue: form.matchValue, permissions: [...form.permissions] }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't add entry: " + (data.error || "unknown error"));
      return;
    }
    setForm({ matchType: form.matchType, matchValue: "", permissions: new Set() });
    await load();
  }

  async function remove(id) {
    const res = await fetch(`/api/staff/whitelist/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      alert("Couldn't remove entry: " + (data.error || "unknown error"));
      return;
    }
    await load();
  }

  if (entries === null) return <p className="auth-hint">Loading...</p>;

  const groups = [...new Set(catalog.map((p) => p.group))];

  function labelForPermission(key) {
    if (key.startsWith("forms.manage:")) {
      const slug = key.slice("forms.manage:".length);
      const f = forms.find((x) => x.slug === slug);
      return `Form: ${f?.title || slug}`;
    }
    const appMatch = key.match(/^applications\.(view|decide|delete):(.+)/);
    if (appMatch) {
      const [, action, slug] = appMatch;
      const f = forms.find((x) => x.slug === slug);
      const actionLabel = { view: "View", decide: "Decide", delete: "Delete" }[action];
      return `${f?.title || slug} — ${actionLabel}`;
    }
    const p = catalog.find((c) => c.key === key);
    return p?.label || key;
  }

  return (
    <div>
      <form onSubmit={add} style={{ marginBottom: 24 }}>
        <div className="posting-grid" style={{ marginBottom: 14 }}>
          <div className="field-sm">
            <label>Type</label>
            <select value={form.matchType} onChange={(e) => setForm({ ...form, matchType: e.target.value })}>
              <option value="role">Group role</option>
              <option value="username">Username</option>
            </select>
          </div>
          <div className="field-sm">
            <label>{form.matchType === "role" ? "Exact role name" : "Roblox username"}</label>
            <input value={form.matchValue} onChange={(e) => setForm({ ...form, matchValue: e.target.value })} required />
          </div>
        </div>

        <div className="field-sm">
          <label>Permissions</label>
          <div className="permission-groups">
            {groups.map((group) => (
              <div className="permission-group" key={group}>
                <div className="permission-group-title">{group}</div>
                {catalog.filter((p) => p.group === group).map((p) => (
                  <label key={p.key} className="permission-checkbox">
                    <input type="checkbox" checked={form.permissions.has(p.key)} onChange={() => togglePerm(p.key)} />
                    {p.label}
                  </label>
                ))}

                {group === "Forms" && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed var(--line)" }}>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 6 }}>
                      Or grant access to specific forms only (instead of "All forms" above):
                    </div>
                    {forms.length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>No forms created yet.</div>
                    ) : (
                      forms.map((f) => {
                        const key = `forms.manage:${f.slug}`;
                        return (
                          <label key={key} className="permission-checkbox">
                            <input type="checkbox" checked={form.permissions.has(key)} onChange={() => togglePerm(key)} />
                            {f.title}
                          </label>
                        );
                      })
                    )}
                  </div>
                )}

                {group === "Applications" && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px dashed var(--line)" }}>
                    <div style={{ fontSize: 11.5, color: "var(--muted)", marginBottom: 6 }}>
                      Or grant specific actions for one form's applications only (instead of the "all forms" checkboxes above):
                    </div>
                    {forms.length === 0 ? (
                      <div style={{ fontSize: 12, color: "var(--muted)" }}>No forms created yet.</div>
                    ) : (
                      forms.map((f) => (
                        <div key={f.slug} style={{ marginBottom: 8 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 3 }}>{f.title}</div>
                          <div style={{ display: "flex", gap: 14 }}>
                            {["view", "decide", "delete"].map((action) => {
                              const key = `applications.${action}:${f.slug}`;
                              return (
                                <label key={key} className="permission-checkbox" style={{ marginBottom: 0 }}>
                                  <input type="checkbox" checked={form.permissions.has(key)} onChange={() => togglePerm(key)} />
                                  {action === "view" ? "View" : action === "decide" ? "Decide" : "Delete"}
                                </label>
                              );
                            })}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <button className="btn btn-primary" style={{ marginTop: 14 }}>Add to whitelist</button>
      </form>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Type</th><th>Value</th><th>Permissions</th><th></th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{e.match_type === "role" ? "Role" : "Username"}</td>
                <td>{e.match_value}</td>
                <td>
                  {(e.permissions || []).map((key) => (
                    <span className="tag" key={key} style={{ marginRight: 6, marginBottom: 4, display: "inline-block" }}>{labelForPermission(key)}</span>
                  ))}
                </td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => remove(e.id)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function BlacklistTab() {
  const [entries, setEntries] = useState(null);
  const [forms, setForms] = useState([]);
  const [form, setForm] = useState({ matchType: "role", matchValue: "", scope: "all", formSlugs: new Set() });

  useEffect(() => { load(); }, []);

  async function load() {
    const [blacklistRes, formsRes] = await Promise.all([
      fetch("/api/staff/blacklist"),
      fetch("/api/staff/forms-list"),
    ]);
    const blacklistData = await blacklistRes.json();
    const formsData = await formsRes.json();
    setEntries(blacklistData.blacklist || []);
    setForms(formsData.forms || []);
  }

  function toggleSlug(slug) {
    setForm((f) => {
      const next = new Set(f.formSlugs);
      if (next.has(slug)) next.delete(slug); else next.add(slug);
      return { ...f, formSlugs: next };
    });
  }

  async function add(e) {
    e.preventDefault();
    const res = await fetch("/api/staff/blacklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        matchType: form.matchType,
        matchValue: form.matchValue,
        scope: form.scope,
        formSlugs: [...form.formSlugs],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert("Couldn't add entry: " + (data.error || "unknown error"));
      return;
    }
    setForm({ matchType: form.matchType, matchValue: "", scope: "all", formSlugs: new Set() });
    await load();
  }

  async function remove(id) {
    const res = await fetch(`/api/staff/blacklist/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = await res.json();
      alert("Couldn't remove entry: " + (data.error || "unknown error"));
      return;
    }
    await load();
  }

  if (entries === null) return <p className="auth-hint">Loading...</p>;

  return (
    <div>
      <p className="auth-hint">Blocked people/roles can't submit an application to the form(s) below - the button is hidden and the server refuses it either way.</p>
      <form onSubmit={add} style={{ marginBottom: 24 }}>
        <div className="posting-grid" style={{ marginBottom: 14 }}>
          <div className="field-sm">
            <label>Type</label>
            <select value={form.matchType} onChange={(e) => setForm({ ...form, matchType: e.target.value })}>
              <option value="role">Group role</option>
              <option value="username">Username</option>
            </select>
          </div>
          <div className="field-sm">
            <label>{form.matchType === "role" ? "Exact role name" : "Roblox username"}</label>
            <input value={form.matchValue} onChange={(e) => setForm({ ...form, matchValue: e.target.value })} required />
          </div>
        </div>

        <div className="field-sm">
          <label>Scope</label>
          <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })}>
            <option value="all">All forms</option>
            <option value="specific">Specific form(s) only</option>
          </select>
        </div>

        {form.scope === "specific" && (
          <div className="field-sm">
            <label>Which form(s)</label>
            <div className="permission-group">
              {forms.length === 0 ? (
                <div style={{ fontSize: 12, color: "var(--muted)" }}>No forms created yet.</div>
              ) : (
                forms.map((f) => (
                  <label key={f.slug} className="permission-checkbox">
                    <input type="checkbox" checked={form.formSlugs.has(f.slug)} onChange={() => toggleSlug(f.slug)} />
                    {f.title}
                  </label>
                ))
              )}
            </div>
          </div>
        )}

        <button className="btn btn-primary" style={{ marginTop: 14 }}>Add to blacklist</button>
      </form>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Type</th><th>Value</th><th>Scope</th><th></th></tr></thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                <td>{e.match_type === "role" ? "Role" : "Username"}</td>
                <td>{e.match_value}</td>
                <td>
                  {e.scope === "all"
                    ? <span className="tag">All forms</span>
                    : (e.form_slugs || []).map((slug) => {
                        const f = forms.find((x) => x.slug === slug);
                        return <span className="tag" key={slug} style={{ marginRight: 6, marginBottom: 4, display: "inline-block" }}>{f?.title || slug}</span>;
                      })}
                </td>
                <td><button className="btn btn-ghost btn-sm" onClick={() => remove(e.id)}>Remove</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AccountsTab() {
  const [accounts, setAccounts] = useState(null);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [loadError, setLoadError] = useState("");

  useEffect(() => { load(); }, []);

  async function load() {
    setLoadError("");
    const res = await fetch("/api/staff/accounts");
    const data = await res.json();
    if (!res.ok) {
      setLoadError(data.error || "Couldn't load accounts.");
      setAccounts([]);
      return;
    }
    setAccounts(data.accounts || []);
  }

  async function resetVerification(id, username) {
    if (!confirm(`Reset verification for @${username}? They'll need to redo the Roblox bio code and set a new password. Everything else (applications, LOA history, sessions, linked Discord) stays exactly as-is.`)) return;
    setBusyId(id);
    try {
      const res = await fetch(`/api/staff/accounts/${id}/reset-verification`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        alert("Couldn't reset: " + (data.error || "unknown error"));
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  if (accounts === null) return <p className="auth-hint">Loading...</p>;

  const filtered = accounts.filter((a) => a.roblox_username.toLowerCase().includes(search.toLowerCase()));

  return (
    <div>
      <p className="auth-hint">
        For people who lost access to their account (forgot their password, or the code never made it into their
        Roblox bio correctly). Resetting only clears their password and verification status - applications, LOA
        history, session sign-ups, and their linked Discord ID are untouched. They'll see "Create account" again
        and go through the bio-code step once more to set a new password.
      </p>
      {loadError && <div className="auth-error">{loadError}</div>}
      <div className="field-sm" style={{ maxWidth: 320, marginBottom: 16 }}>
        <input placeholder="Search by username..." value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      <div className="staff-table-wrap">
        <table className="staff-table">
          <thead><tr><th>Username</th><th>Roblox ID</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {filtered.map((a) => (
              <tr key={a.id}>
                <td>@{a.roblox_username}</td>
                <td className="mono">{a.roblox_id}</td>
                <td>{a.verified ? <span className="tag">verified</span> : <span className="tag" style={{ background: "rgba(196,72,60,.12)", color: "var(--red)" }}>not verified</span>}</td>
                <td>
                  <button className="btn btn-ghost btn-sm" disabled={busyId === a.id} onClick={() => resetVerification(a.id, a.roblox_username)}>
                    Reset verification
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function LogsTab() {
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

/* =========================== SCHEDULE BOARD =========================== */

const TYPE_LABEL = {
  training: "Training",
  shift: "Shift",
  event: "Event",
  promotional_shift: "Promotional Shift",
};

const SESSION_STATUS_LABEL = {
  scheduled: "SCHEDULED",
  in_progress: "IN PROGRESS",
  delayed: "DELAYED",
  completed: "COMPLETED",
  cancelled: "CANCELLED",
};

function formatWhen(s) {
  const d = new Date(s.startsAt);
  const dateStr = d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const timeStr = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  if (s.status === "scheduled") {
    if (s.minutesUntilStart < 60) return `${dateStr}, ${timeStr} · in ${Math.max(s.minutesUntilStart, 0)}m`;
    if (s.minutesUntilStart < 60 * 24) return `${dateStr}, ${timeStr} · in ${Math.round(s.minutesUntilStart / 60)}h`;
    return `${dateStr}, ${timeStr}`;
  }
  return `${dateStr}, ${timeStr}`;
}

function LoaPage({ authUser, staff, openProfile, onBack, onSubmitted }) {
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
      await onSubmitted?.();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="staff-wrap">
      <button className="back-link" onClick={onBack}>&larr; Back to careers</button>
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

function SessionsBoard({ sessions, authUser, onToggleRsvp, openProfile, onBack }) {
  const active = sessions.filter((s) => s.status !== "completed");
  const past = sessions.filter((s) => s.status === "completed");

  return (
    <div className="staff-wrap">
      <button className="back-link" onClick={onBack}>&larr; Back to careers</button>
      <div className="staff-head">
        <h1 className="role-title">Schedule Board</h1>
      </div>
      <p className="auth-hint" style={{ marginBottom: 20 }}>
        Trainings, shifts, events, and promotional shifts — synced with Discord and in-game.
      </p>

      {active.length === 0 ? (
        <p className="auth-hint">No sessions scheduled right now.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {active.map((s) => (
            <SessionCard key={s.id} s={s} authUser={authUser} onToggleRsvp={onToggleRsvp} openProfile={openProfile} />
          ))}
        </div>
      )}

      {past.length > 0 && (
        <>
          <h3 style={{ fontSize: 13, color: "var(--muted)", marginTop: 30, marginBottom: 12 }}>Recently finished</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, opacity: 0.6 }}>
            {past.map((s) => (
              <SessionCard key={s.id} s={s} authUser={authUser} onToggleRsvp={onToggleRsvp} openProfile={openProfile} readOnly />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

const AVATAR_COLORS = ["#1B2A4A", "#B9822A", "#2F8F6C", "#7A4FB5", "#C4483C", "#2E6E9E"];
function avatarColor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function Avatar({ username, size = 22 }) {
  const initial = (username || "?")[0]?.toUpperCase() || "?";
  return (
    <span
      className="avatar-bubble"
      style={{ width: size, height: size, fontSize: size * 0.46, background: avatarColor(username || "") }}
      title={"@" + username}
    >
      {initial}
    </span>
  );
}

function HostRow({ hostUsername, coHosts }) {
  return (
    <div className="host-row">
      <span className="host-chip"><Avatar username={hostUsername} size={18} />@{hostUsername}</span>
      {(coHosts || []).map((c) => (
        <span className="cohost-chip" key={c}><Avatar username={c} size={18} />@{c}</span>
      ))}
    </div>
  );
}

function SessionCard({ s, authUser, onToggleRsvp, openProfile, readOnly }) {
  const full = s.capacity != null && s.rsvpCount >= s.capacity && !s.iAmGoing;
  return (
    <div className="job-card session-card">
      <div className="job-stub" style={{ background: TYPE_COLOR[s.type] || "var(--navy)" }}></div>
      <div className="job-body">
        <div className="job-top">
          <div>
            <p className="job-dept" style={{ color: TYPE_COLOR[s.type] || "var(--amber-deep)" }}>{TYPE_LABEL[s.type] || s.type}</p>
            <p className="job-title">{s.title}</p>
          </div>
          <span className={"status-pill " + s.status}>{SESSION_STATUS_LABEL[s.status]}</span>
        </div>
        {s.description && <p className="session-description">{s.description}</p>}
        <HostRow hostUsername={s.hostUsername} coHosts={s.coHosts} />
        <div className="job-foot">
          <span className="job-req">
            {formatWhen(s)} · {s.durationMinutes}m {s.capacity != null && `· ${s.rsvpCount}/${s.capacity} spots`}
          </span>
          {!readOnly && s.status !== "completed" && (
            authUser ? (
              <button
                className={s.iAmGoing ? "btn btn-ghost btn-sm" : "btn btn-amber btn-sm"}
                disabled={full}
                onClick={() => onToggleRsvp(s.id)}
              >
                {s.iAmGoing ? "Cancel Notify" : full ? "Full" : "Notify Me"}
              </button>
            ) : (
              <button className="btn btn-ghost btn-sm" onClick={openProfile}>Sign in to get notified</button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

const TYPE_COLOR = {
  training: "#D9539B",
  shift: "#C4483C",
  event: "#2F8F6C",
  promotional_shift: "#B9822A",
};

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function startOfWeek(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = (day === 0 ? -6 : 1) - day; // shift back to Monday
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function SessionsTab({ permissions, myUsername }) {
  const [subTab, setSubTab] = useState("board"); // "board" | "recurring"
  const [sessions, setSessions] = useState(null);
  const [recurrences, setRecurrences] = useState(null);
  const [showNewSession, setShowNewSession] = useState(false);
  const [showNewRecurring, setShowNewRecurring] = useState(false);
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => new Date());
  const [showMineOnly, setShowMineOnly] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [attendees, setAttendees] = useState(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => { load(); }, []);

  async function load() {
    const [sRes, rRes] = await Promise.all([
      fetch("/api/staff/sessions"),
      fetch("/api/staff/session-recurrences"),
    ]);
    const sData = await sRes.json();
    const rData = await rRes.json();
    setSessions(sData.sessions || []);
    setRecurrences(rData.recurrences || []);
  }

  async function createSession(payload) {
    const res = await fetch("/api/staff/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) { alert("Couldn't create session: " + (data.error || "unknown error")); return; }
    setShowNewSession(false);
    await load();
  }

  async function createRecurrence(payload) {
    const res = await fetch("/api/staff/session-recurrences", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) { alert("Couldn't create recurring session: " + (data.error || "unknown error")); return; }
    setShowNewRecurring(false);
    await load();
  }

  async function toggleRecurrence(id, active) {
    const res = await fetch(`/api/staff/session-recurrences/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (!res.ok) { const d = await res.json(); alert("Couldn't update: " + (d.error || "unknown error")); return; }
    await load();
  }

  async function deleteRecurrence(id) {
    if (!confirm("Stop this recurring session? Sessions already generated from it are kept - this just stops making new ones.")) return;
    const res = await fetch(`/api/staff/session-recurrences/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); alert("Couldn't delete: " + (d.error || "unknown error")); return; }
    await load();
  }

  async function act(id, action, extra) {
    const res = await fetch(`/api/staff/sessions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...extra }),
    });
    if (!res.ok) { const d = await res.json(); alert("Couldn't update session: " + (d.error || "unknown error")); return; }
    await load();
  }

  async function remove(id) {
    if (!confirm("Delete this session permanently? This can't be undone.")) return;
    const res = await fetch(`/api/staff/sessions/${id}`, { method: "DELETE" });
    if (!res.ok) { const d = await res.json(); alert("Couldn't delete: " + (d.error || "unknown error")); return; }
    setSelectedId(null);
    await load();
  }

  async function selectSession(id) {
    if (selectedId === id) { setSelectedId(null); setEditing(false); return; }
    setSelectedId(id);
    setEditing(false);
    setAttendees(null);
    const res = await fetch(`/api/staff/sessions/${id}`);
    const data = await res.json();
    setAttendees(data.attendees || []);
  }

  async function saveEdit(id, payload) {
    const res = await fetch(`/api/staff/sessions/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) { const d = await res.json(); alert("Couldn't save changes: " + (d.error || "unknown error")); return; }
    setEditing(false);
    await load();
  }

  if (sessions === null || recurrences === null) return <p className="auth-hint">Loading...</p>;

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });

  const dayKey = selectedDay.toDateString();
  let daySessions = sessions.filter((s) => new Date(s.startsAt).toDateString() === dayKey);
  if (showMineOnly) {
    daySessions = daySessions.filter((s) => s.hostUsername === myUsername || (s.coHosts || []).includes(myUsername));
  }
  const columns = Object.keys(TYPE_LABEL).filter((t) => daySessions.some((s) => s.type === t));
  const selected = sessions.find((s) => s.id === selectedId);

  return (
    <div>
      <div className="staff-actions" style={{ marginBottom: 16 }}>
        <button className={"staff-tab" + (subTab === "board" ? " active" : "")} onClick={() => setSubTab("board")}>Board</button>
        <button className={"staff-tab" + (subTab === "recurring" ? " active" : "")} onClick={() => setSubTab("recurring")}>Recurring</button>
        <span style={{ flex: 1 }} />
        {subTab === "board" ? (
          <button className="btn btn-amber btn-sm" onClick={() => { setShowNewSession((v) => !v); setShowNewRecurring(false); }}>
            {showNewSession ? "Cancel" : "+ New session"}
          </button>
        ) : (
          <button className="btn btn-amber btn-sm" onClick={() => { setShowNewRecurring((v) => !v); setShowNewSession(false); }}>
            {showNewRecurring ? "Cancel" : "+ New recurring session"}
          </button>
        )}
      </div>

      {showNewSession && <NewSessionForm onCreate={createSession} permissions={permissions} />}
      {showNewRecurring && <RecurringSessionForm onCreate={createRecurrence} permissions={permissions} />}

      {subTab === "recurring" ? (
        <RecurringList recurrences={recurrences} onToggle={toggleRecurrence} onDelete={deleteRecurrence} />
      ) : (
        <>
          <div className="week-strip">
            {weekDays.map((d) => {
              const isSelected = d.toDateString() === selectedDay.toDateString();
              const isToday = d.toDateString() === new Date().toDateString();
              return (
                <button
                  key={d.toISOString()}
                  className={"week-day" + (isSelected ? " selected" : "") + (isToday ? " today" : "")}
                  onClick={() => setSelectedDay(d)}
                >
                  <span className="week-day-label">{WEEKDAY_LABELS[d.getDay()]}</span>
                  <span className="week-day-num">{d.getDate()}</span>
                </button>
              );
            })}
            <div style={{ display: "flex", gap: 6, marginLeft: 12 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => { const w = new Date(weekStart); w.setDate(w.getDate() - 7); setWeekStart(w); }}>&larr;</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { setWeekStart(startOfWeek(new Date())); setSelectedDay(new Date()); }}>Today</button>
              <button className="btn btn-ghost btn-sm" onClick={() => { const w = new Date(weekStart); w.setDate(w.getDate() + 7); setWeekStart(w); }}>&rarr;</button>
            </div>
          </div>

          <div className="session-legend">
            <label className="permission-checkbox" style={{ marginBottom: 0, marginRight: 14 }}>
              <input type="checkbox" checked={showMineOnly} onChange={(e) => setShowMineOnly(e.target.checked)} />
              Show my sessions only
            </label>
            {Object.entries(TYPE_LABEL).map(([key, label]) => (
              <span key={key} className="legend-chip">
                <span className="legend-dot" style={{ background: TYPE_COLOR[key] }}></span>{label}
              </span>
            ))}
          </div>

          {columns.length === 0 ? (
            <p className="auth-hint">No sessions on this day.</p>
          ) : (
            <div className="session-columns">
              {columns.map((type) => (
                <div className="session-column" key={type}>
                  <div className="session-column-head">
                    <span className="legend-dot" style={{ background: TYPE_COLOR[type] }}></span>
                    {TYPE_LABEL[type]}
                  </div>
                  {daySessions
                    .filter((s) => s.type === type)
                    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
                    .map((s) => (
                      <button
                        key={s.id}
                        className={"session-mini-card" + (selectedId === s.id ? " selected" : "")}
                        style={{ borderLeftColor: TYPE_COLOR[type] }}
                        onClick={() => selectSession(s.id)}
                      >
                        <div className="session-mini-time">
                          {new Date(s.startsAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                          {s.statusOverride && <span className="tag" style={{ marginLeft: 6 }}>forced: {s.statusOverride}</span>}
                        </div>
                        <div className="session-mini-title">{s.title}</div>
                        <div className="session-mini-foot">
                          {s.status === "cancelled" ? (
                            <span className="status-chip cancelled">cancelled</span>
                          ) : (
                            <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                              {s.rsvpCount} signed up{s.capacity != null ? `/${s.capacity}` : ""}
                            </span>
                          )}
                        </div>
                      </button>
                    ))}
                </div>
              ))}
            </div>
          )}

          {selected && (
            <div className="session-detail">
              <div className="card-head">
                <h3 style={{ margin: 0, fontSize: 15 }}>{selected.title}</h3>
                <button className="btn btn-ghost btn-sm" onClick={() => { setSelectedId(null); setEditing(false); }}>Close</button>
              </div>

              {editing && selected.canEdit ? (
                <EditSessionForm
                  session={selected}
                  permissions={permissions}
                  onSave={(payload) => saveEdit(selected.id, payload)}
                  onCancel={() => setEditing(false)}
                />
              ) : (
                <>
                  <HostRow hostUsername={selected.hostUsername} coHosts={selected.coHosts} />
                  <p style={{ fontSize: 13, color: "var(--muted)", margin: "6px 0 10px" }}>
                    {TYPE_LABEL[selected.type]} · {new Date(selected.startsAt).toLocaleString()} · {selected.durationMinutes}m
                    {selected.capacity != null && ` · capacity ${selected.capacity}`}
                  </p>
                  {selected.description && (
                    <p className="session-description" style={{ marginBottom: 14 }}>{selected.description}</p>
                  )}

                  {selected.canEdit ? (
                    <>
                      <div className="field-sm" style={{ maxWidth: 280 }}>
                        <label>Status</label>
                        <select
                          value={selected.statusOverride || "auto"}
                          onChange={(e) => act(selected.id, "set_status", { status: e.target.value === "auto" ? null : e.target.value })}
                        >
                          <option value="auto">Automatic (based on time)</option>
                          <option value="scheduled">Force: Scheduled</option>
                          <option value="in_progress">Force: In Progress</option>
                          <option value="delayed">Force: Delayed</option>
                          <option value="completed">Force: Completed</option>
                        </select>
                      </div>

                      <div className="staff-actions" style={{ marginTop: 12 }}>
                        <button className="btn btn-primary btn-sm" onClick={() => setEditing(true)}>Edit session</button>
                        {selected.status !== "cancelled" ? (
                          <button className="btn btn-ghost btn-sm" onClick={() => act(selected.id, "cancel")}>Cancel session</button>
                        ) : (
                          <button className="btn btn-ghost btn-sm" onClick={() => act(selected.id, "reinstate")}>Reinstate</button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => remove(selected.id)}>Delete</button>
                      </div>
                    </>
                  ) : (
                    <p className="auth-hint" style={{ margin: "8px 0 0" }}>
                      View only. Only the host, a co-host, or someone with the "Edit all sessions" permission can edit this session.
                    </p>
                  )}
                </>
              )}

              <div className="answers-box" style={{ marginTop: 14 }}>
                <div className="answer-q">SIGNED UP ({attendees?.length ?? "..."})</div>
                {attendees === null ? (
                  <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Loading...</span>
                ) : attendees.length === 0 ? (
                  <span style={{ fontSize: 12.5, color: "var(--muted)" }}>Nobody yet.</span>
                ) : (
                  attendees.map((a, i) => <span key={i} className="mono" style={{ marginRight: 10 }}>@{a}</span>)
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function toLocalInput(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function EditSessionForm({ session, permissions, onSave, onCancel }) {
  const canEditAll = permissions?.has("sessions.edit_all");
  const allowedTypes = SESSION_TYPES.filter(
    (t) => canEditAll || t.value === session.type || permissions?.has(t.permKey) || permissions?.has("sessions.host.all")
  );

  const [form, setForm] = useState({
    type: session.type,
    title: session.title,
    description: session.description || "",
    hostUsername: session.hostUsername,
    coHostsText: (session.coHosts || []).join(", "),
    startsAt: toLocalInput(session.startsAt),
    durationMinutes: session.durationMinutes,
    capacity: session.capacity ?? "",
  });
  const [saving, setSaving] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setSaving(true);
    await onSave({
      type: form.type,
      title: form.title,
      description: form.description,
      hostUsername: form.hostUsername,
      coHosts: form.coHostsText.split(",").map((c) => c.trim()).filter(Boolean),
      startsAt: new Date(form.startsAt).toISOString(),
      durationMinutes: Number(form.durationMinutes) || 60,
      capacity: form.capacity === "" ? null : Number(form.capacity),
    });
    setSaving(false);
  }

  return (
    <form className="posting-form" onSubmit={submit} style={{ marginTop: 6 }}>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {allowedTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm" style={{ gridColumn: "1 / -1" }}>
          <label>Description (shown on the public board and in-game)</label>
          <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="field-sm"><label>Host (username)</label><input value={form.hostUsername} onChange={(e) => setForm({ ...form, hostUsername: e.target.value })} required /></div>
        <div className="field-sm"><label>Co-hosts (comma-separated)</label><input value={form.coHostsText} onChange={(e) => setForm({ ...form, coHostsText: e.target.value })} /></div>
        <div className="field-sm"><label>Date & time</label><input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} required /></div>
        <div className="field-sm"><label>Duration (minutes)</label><input type="number" min="1" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} required /></div>
        <div className="field-sm"><label>Capacity (empty = unlimited)</label><input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
      </div>
      <p className="auth-hint" style={{ marginTop: 0 }}>
        If you change the date/time, everyone who signed up will be notified that the session was rescheduled.
        If you remove yourself as host/co-host you will no longer be able to edit this session.
      </p>
      <div className="staff-actions">
        <button className="btn btn-primary btn-sm" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function RecurringList({ recurrences, onToggle, onDelete }) {
  if (recurrences.length === 0) return <p className="auth-hint">No recurring sessions set up yet.</p>;
  return (
    <div className="staff-table-wrap">
      <table className="staff-table">
        <thead><tr><th>Type</th><th>Title</th><th>Host</th><th>Every</th><th>Time (UTC)</th><th>Status</th><th></th></tr></thead>
        <tbody>
          {recurrences.map((r) => (
            <tr key={r.id}>
              <td><span className="legend-dot" style={{ background: TYPE_COLOR[r.type], marginRight: 6 }}></span>{TYPE_LABEL[r.type]}</td>
              <td>{r.title}</td>
              <td>@{r.host_username}</td>
              <td>{WEEKDAY_LABELS[r.day_of_week]}</td>
              <td className="mono">{r.time_of_day}</td>
              <td>{r.active ? <span className="tag">active</span> : <span className="tag" style={{ background: "rgba(92,100,120,.15)", color: "var(--muted)" }}>paused</span>}</td>
              <td>
                <div className="staff-actions">
                  <button className="btn btn-ghost btn-sm" onClick={() => onToggle(r.id, !r.active)}>{r.active ? "Pause" : "Resume"}</button>
                  <button className="btn btn-danger btn-sm" onClick={() => onDelete(r.id)}>Delete</button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SESSION_TYPES = [
  { value: "training", label: "Training", permKey: "sessions.host.training" },
  { value: "shift", label: "Shift", permKey: "sessions.host.shift" },
  { value: "event", label: "Event", permKey: "sessions.host.event" },
  { value: "promotional_shift", label: "Promotional Shift", permKey: "sessions.host.promotional_shift" },
];

function useAllowedTypes(permissions) {
  return SESSION_TYPES.filter((t) => permissions?.has(t.permKey) || permissions?.has("sessions.host.all"));
}

function NewSessionForm({ onCreate, permissions }) {
  const allowedTypes = useAllowedTypes(permissions);

  const [form, setForm] = useState({
    type: allowedTypes[0]?.value || "training",
    title: "",
    description: "",
    hostUsername: "",
    coHostsText: "",
    startsAt: "",
    durationMinutes: 60,
    capacity: "",
  });

  function submit(e) {
    e.preventDefault();
    const coHosts = form.coHostsText.split(",").map((s) => s.trim()).filter(Boolean);
    onCreate({
      type: form.type,
      title: form.title,
      description: form.description,
      hostUsername: form.hostUsername,
      coHosts,
      startsAt: new Date(form.startsAt).toISOString(),
      durationMinutes: Number(form.durationMinutes) || 60,
      capacity: form.capacity ? Number(form.capacity) : null,
    });
  }

  if (allowedTypes.length === 0) {
    return <p className="auth-hint">You don't have permission to host any session type yet. Ask an admin to grant one in the Whitelist tab.</p>;
  }

  return (
    <form className="posting-form" onSubmit={submit}>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {allowedTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm" style={{ gridColumn: "1 / -1" }}>
          <label>Description (optional — shown on the public board and in-game)</label>
          <textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div className="field-sm"><label>Host (username)</label><input value={form.hostUsername} onChange={(e) => setForm({ ...form, hostUsername: e.target.value })} required /></div>
        <div className="field-sm"><label>Co-hosts (comma-separated)</label><input value={form.coHostsText} onChange={(e) => setForm({ ...form, coHostsText: e.target.value })} /></div>
        <div className="field-sm"><label>Date & time</label><input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} required /></div>
        <div className="field-sm"><label>Duration (minutes)</label><input type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} /></div>
        <div className="field-sm"><label>Capacity (empty = unlimited)</label><input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
      </div>
      <button className="btn btn-primary">Create session</button>
    </form>
  );
}

function RecurringSessionForm({ onCreate, permissions }) {
  const allowedTypes = useAllowedTypes(permissions);

  const [form, setForm] = useState({
    type: allowedTypes[0]?.value || "training",
    title: "",
    hostUsername: "",
    coHostsText: "",
    dayOfWeek: 1,
    timeOfDay: "19:00",
    durationMinutes: 60,
    capacity: "",
  });

  function submit(e) {
    e.preventDefault();
    const coHosts = form.coHostsText.split(",").map((s) => s.trim()).filter(Boolean);
    onCreate({
      type: form.type,
      title: form.title,
      hostUsername: form.hostUsername,
      coHosts,
      dayOfWeek: Number(form.dayOfWeek),
      timeOfDay: form.timeOfDay,
      durationMinutes: Number(form.durationMinutes) || 60,
      capacity: form.capacity ? Number(form.capacity) : null,
    });
  }

  if (allowedTypes.length === 0) {
    return <p className="auth-hint">You don't have permission to host any session type yet. Ask an admin to grant one in the Whitelist tab.</p>;
  }

  return (
    <form className="posting-form" onSubmit={submit}>
      <p className="auth-hint" style={{ marginTop: 0 }}>
        This creates a new session automatically every week on the day/time below - kept generated about 4 weeks
        ahead at all times. Time is in <b>UTC</b> (not your local time) to keep it unambiguous.
      </p>
      <div className="posting-grid">
        <div className="field-sm">
          <label>Type</label>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
            {allowedTypes.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Title</label><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
        <div className="field-sm"><label>Host (username)</label><input value={form.hostUsername} onChange={(e) => setForm({ ...form, hostUsername: e.target.value })} required /></div>
        <div className="field-sm"><label>Co-hosts (comma-separated)</label><input value={form.coHostsText} onChange={(e) => setForm({ ...form, coHostsText: e.target.value })} /></div>
        <div className="field-sm">
          <label>Repeats every</label>
          <select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
            {WEEKDAY_LABELS.map((label, idx) => <option key={idx} value={idx}>{label}</option>)}
          </select>
        </div>
        <div className="field-sm"><label>Time (UTC)</label><input type="time" value={form.timeOfDay} onChange={(e) => setForm({ ...form, timeOfDay: e.target.value })} required /></div>
        <div className="field-sm"><label>Duration (minutes)</label><input type="number" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} /></div>
        <div className="field-sm"><label>Capacity (empty = unlimited)</label><input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} /></div>
      </div>
      <button className="btn btn-primary">Create recurring session</button>
    </form>
  );
}
