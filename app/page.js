"use client";

import { useEffect, useState } from "react";

const JOB = {
  slug: "public-affairs",
  title: "Migros Corporation Public Affairs Applications",
  dept: "Public Affairs",
  location: "Migros Corporation Stores",
  pay: "Not Paid",
  type: "Full time",
  posted: "Posted 6 days ago",
  reqCount: 8,
  status: "OPEN",
  about:
    "Migros Corporation is hiring new members for the Public Affairs department. We're looking for responsible, level-headed people who care about the community and can handle sensitive cases with discretion. Successful applicants join the Corporate Team as Intern Corporate. Every application is reviewed in full before results are posted in #careers. Please don't DM staff with questions — open a ticket in our communications server instead.",
  signoff:
    "— Kaan34, Public Affairs Director · Kaan34@migros.net\n— Aylin_PA, Assistant Public Affairs Director · Aylin_PA@migros.net",
  activity: "180 minutes and 1 (one) shift session per week.",
  responsibilities: [
    "Handle enquiries from staff and customers",
    "Handle appeals (acquired at Senior Corporate and above)",
    "Handle moderation, both in-game and in our communications server",
    "Host store shifts",
    "Handle support tickets",
  ],
  requirements: [
    "You must be at least 13 years of age.",
    "You must not have any major previous moderation action.",
    "You must be able to dedicate at least 3 hours in game a week.",
    "You must be able to host or co-host at least one (1) shift in game a week.",
    "You must be professional and mature.",
    "You must be able to work in a team.",
    "You should have previous experience with Roblox group management.",
    "You should have some experience with admin permissions, both Roblox and Discord.",
  ],
};

const QUESTIONS = [
  { id: "q1", label: "Why would you like to apply for this position?" },
  { id: "q2", label: "What is your previous experience within Roblox groups?" },
  { id: "q3", label: "What skills do you have which will help you in this position at Migros Corporation?" },
  { id: "q4", label: "What makes us choose you, over other applicants?" },
  { id: "q5", label: "How can you benefit Migros Corporation?" },
  { id: "q6", label: "Give us an example of a time you have shown teamworking skills." },
  { id: "q7", label: "Give us an example of a time you had a disagreement and how you overcame it, and what you learnt from it." },
];

const SECTION_QUESTIONS = [["q1", "q2"], ["q3", "q4"], ["q5"], ["q6", "q7"]];
const TOTAL_SECTIONS = SECTION_QUESTIONS.length;

function sentenceCount(txt) {
  return (txt.match(/[.!?]+(\s|$)/g) || []).length;
}

export default function Page() {
  const [view, setView] = useState("landing");
  const [section, setSection] = useState(0);
  const [answers, setAnswers] = useState({});

  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [authTab, setAuthTab] = useState("login");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [registerUsername, setRegisterUsername] = useState("");
  const [registerStep, setRegisterStep] = useState(1);
  const [registerData, setRegisterData] = useState(null);
  const [registerPassword, setRegisterPassword] = useState("");

  useEffect(() => {
    fetchMe();
  }, []);

  async function fetchMe() {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/me");
      const data = await res.json();
      setAuthUser(data.user);
    } finally {
      setAuthLoading(false);
    }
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
  }

  async function submitApplication() {
    const res = await fetch("/api/application", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobSlug: JOB.slug, answers }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Could not submit your application.");
      return;
    }
    setSection(TOTAL_SECTIONS + 1);
    await fetchMe();
  }

  return (
    <>
      <div className="topbar">
        <div className="brand">
          <div className="brand-mark">M</div>
          <div>
            <div className="brand-name">Migros Corporation</div>
            <div className="brand-sub">Careers Gateway</div>
          </div>
        </div>
        <div className="topbar-right">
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
              handleLogout={handleLogout}
              resetAuthFlow={resetAuthFlow}
            />
          )}
        </div>
      </div>

      {view === "landing" ? (
        <Landing onApply={() => { setView("apply"); setSection(0); }} />
      ) : (
        <Apply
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

      <footer>
        Migros Corporation is a Roblox group and is not affiliated with, endorsed by, or connected to Migros Ticaret A.Ş. or any real retail company.
      </footer>
    </>
  );
}

function Landing({ onApply }) {
  return (
    <>
      <div className="hero">
        <div className="eyebrow"><span className="dot"></span>NOW HIRING · PUBLIC AFFAIRS</div>
        <h1>Want to join the Staffing Team?</h1>
        <p>Explore careers across our fast-growing, highly organized, and forever-expanding retail community.</p>
      </div>
      <div className="listings">
        <div className="job-card">
          <div className="job-stub"></div>
          <div className="job-body">
            <div className="job-top">
              <div>
                <p className="job-title">{JOB.title}</p>
                <p className="job-dept">{JOB.dept}</p>
              </div>
              <span className="status-pill">{JOB.status}</span>
            </div>
            <p className="job-meta">{JOB.reqCount} requirements · {JOB.posted}</p>
            <div className="job-foot">
              <span className="job-req">Migros Corporation Public Affairs Department Applications</span>
              <button className="btn btn-amber" onClick={onApply}>View &amp; Apply</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Apply({ section, setSection, answers, setAnswers, authUser, openProfile, onBack, onSubmit }) {
  return (
    <div className="apply-wrap">
      <div>
        <button className="back-link" onClick={onBack}>&larr; Back to careers</button>
        <h1 className="role-title">{JOB.title}</h1>
        <div className="tag-row">
          <span className="tag">📍 <b>{JOB.location}</b></span>
          <span className="tag">💰 <b>{JOB.pay}</b></span>
          <span className="tag">🕓 <b>{JOB.type}</b></span>
          <span className="tag">🗓 <b>{JOB.posted}</b></span>
        </div>

        <div className="role-block">
          <h3>About the role</h3>
          <p>{JOB.about}</p>
          <p className="signoff">{JOB.signoff.split("\n").map((l, i) => <span key={i}>{l}<br /></span>)}</p>
        </div>

        <div className="role-block">
          <h3>Activity requirements</h3>
          <p>{JOB.activity}</p>
        </div>

        <div className="role-block">
          <h3>Key responsibilities</h3>
          <ul>{JOB.responsibilities.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>

        <div className="role-block">
          <h3>Requirements</h3>
          <ul>{JOB.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul>
        </div>
      </div>

      <div className="form-card">
        <div className="form-card-head">
          <h2>Apply for this position</h2>
          <p>Join our team and make an impact on the community.</p>
        </div>
        <div className="form-card-body">
          {section === 0 && (
            <IdentityStep authUser={authUser} openProfile={openProfile} onContinue={() => setSection(1)} />
          )}
          {section >= 1 && section <= TOTAL_SECTIONS && (
            <QuestionSection
              section={section}
              setSection={setSection}
              answers={answers}
              setAnswers={setAnswers}
              onSubmit={onSubmit}
            />
          )}
          {section > TOTAL_SECTIONS && <Confirm />}
        </div>
      </div>
    </div>
  );
}

function IdentityStep({ authUser, openProfile, onContinue }) {
  return (
    <>
      <div className="section-label">SECTION 0 OF {TOTAL_SECTIONS} · VERIFY IDENTITY</div>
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

function QuestionSection({ section, setSection, answers, setAnswers, onSubmit }) {
  const dots = Array.from({ length: TOTAL_SECTIONS }, (_, i) => {
    const idx = i + 1;
    let cls = "step-dot";
    if (idx < section) cls += " done";
    else if (idx === section) cls += " current";
    return <div key={idx} className={cls}></div>;
  });

  const qIds = SECTION_QUESTIONS[section - 1];

  function next() {
    const missing = qIds.filter((id) => !(answers[id] || "").trim());
    if (missing.length) {
      alert("Please answer every question in this section before continuing.");
      return;
    }
    if (section === TOTAL_SECTIONS) {
      onSubmit();
    } else {
      setSection(section + 1);
    }
  }

  return (
    <>
      <div className="section-progress">{dots}</div>
      <div className="section-label">SECTION {section} OF {TOTAL_SECTIONS}</div>
      {qIds.map((id) => {
        const q = QUESTIONS.find((x) => x.id === id);
        const val = answers[id] || "";
        const sc = sentenceCount(val);
        return (
          <div className="field" key={id}>
            <label>{q.label} <span className="req">*</span></label>
            <div className="hint">A minimum of 4 sentences is expected. Single-sentence answers will not be accepted.</div>
            <textarea
              placeholder="Your answer..."
              value={val}
              onChange={(e) => setAnswers({ ...answers, [id]: e.target.value })}
            />
            <div className="count">{sc} sentence{sc === 1 ? "" : "s"} detected</div>
          </div>
        );
      })}
      <div className="form-nav">
        <button className="btn btn-ghost" onClick={() => setSection(Math.max(0, section - 1))}>&larr; Previous</button>
        <button className="btn btn-primary" onClick={next}>
          {section === TOTAL_SECTIONS ? "Submit application" : "Next"} &rarr;
        </button>
      </div>
    </>
  );
}

function Confirm() {
  return (
    <div className="confirm-box">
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
  handleLogout, resetAuthFlow,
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
          <button
            className={"tab-btn" + (authTab === "login" ? " active" : "")}
            onClick={() => { setAuthTab("login"); resetAuthFlow(); }}
          >
            Log in
          </button>
          <button
            className={"tab-btn" + (authTab === "register" ? " active" : "")}
            onClick={() => { setAuthTab("register"); resetAuthFlow(); }}
          >
            Create account
          </button>
        </div>

        {authError && <div className="auth-error">{authError}</div>}

        {authTab === "login" ? (
          <form onSubmit={handleLogin}>
            <div className="field-sm">
              <label>Roblox username</label>
              <input
                type="text"
                required
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
              />
            </div>
            <div className="field-sm">
              <label>Password</label>
              <input
                type="password"
                required
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>
              {authBusy ? "Signing in..." : "Log in"}
            </button>
          </form>
        ) : registerStep === 1 ? (
          <form onSubmit={handleRegisterStart}>
            <p className="auth-hint">We'll look up this Roblox account and ask you to confirm ownership before you set a password.</p>
            <div className="field-sm">
              <label>Roblox username</label>
              <input
                type="text"
                required
                value={registerUsername}
                onChange={(e) => setRegisterUsername(e.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>
              {authBusy ? "Looking up..." : "Continue"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleRegisterComplete}>
            <p className="auth-hint">
              Paste this code anywhere in your Roblox profile "About" / bio, save it on Roblox, then set your password below and submit. We'll check your bio at that moment.
            </p>
            <div className="code-box">{registerData?.code}</div>
            <div className="field-sm">
              <label>Choose a password (min. 8 characters)</label>
              <input
                type="password"
                required
                minLength={8}
                value={registerPassword}
                onChange={(e) => setRegisterPassword(e.target.value)}
              />
            </div>
            <button className="btn btn-primary btn-block" disabled={authBusy}>
              {authBusy ? "Verifying..." : "Verify bio & create account"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
