"use client";

import { useEffect, useState, Fragment } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { RichText, useCountdown, questionsToPages } from "@/components/shared";
import { isUpcoming } from "@/lib/postings";

function Landing({ postings, onApply }) {
  // Re-check every second so the badge appears as soon as a scheduled form opens.
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const hiring = postings.some((job) => !isUpcoming(job));

  return (
    <div className="mh-subpage careers-subpage">
      <div className="hero">
        {hiring && <div className="eyebrow"><span className="dot"></span>NOW HIRING</div>}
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
    </div>
  );
}

function JobCard({ job, onApply }) {
  const isFutureScheduled = isUpcoming(job);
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
  const questionNumbers = new Map(sections.flat().map((question, index) => [question.id, index + 1]));

  return (
    <div className="mh-subpage careers-subpage apply-wrap">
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
                <IdentityStep
                  authUser={authUser}
                  openProfile={openProfile}
                  onContinue={() => totalSections === 0 ? onSubmit() : setSection(1)}
                  totalSections={totalSections}
                  image={pageImages["0"]}
                />
              )}
              {section >= 1 && section <= totalSections && (
                <QuestionSection
                  section={section}
                  totalSections={totalSections}
                  questions={sections[section - 1]}
                  questionNumbers={questionNumbers}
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

function QuestionSection({ section, totalSections, questions, questionNumbers, setSection, answers, setAnswers, onSubmit, image }) {
  const dots = Array.from({ length: totalSections }, (_, i) => {
    const idx = i + 1;
    let cls = "step-dot";
    if (idx < section) cls += " done";
    else if (idx === section) cls += " current";
    return <div key={idx} className={cls}></div>;
  });

  function next() {
    const missing = questions.filter((q) => {
      if (q.required === false) return false;
      const answer = answers[q.id];
      return Array.isArray(answer) ? answer.length === 0 : !String(answer || "").trim();
    });
    if (missing.length) {
      alert("Please answer every required question in this section before continuing.");
      return;
    }
    if (section === totalSections) onSubmit();
    else setSection(section + 1);
  }

  return (
    <>
      <PageImage src={image} />
      <div className="section-progress">{dots}</div>
      <div className="section-label">
        {questions[0]?.sectionTitle || `SECTION ${section}`} · {section} OF {totalSections}
      </div>
      {questions[0]?.sectionDescription && (
        <p className="hint" style={{ whiteSpace: "pre-wrap", marginBottom: 18 }}>{questions[0].sectionDescription}</p>
      )}
      {questions.map((q) => {
        const val = answers[q.id] ?? (q.type === "checkboxes" ? [] : "");
        const type = q.type || "paragraph";
        const options = Array.isArray(q.options) ? q.options : [];
        const update = (value) => setAnswers({ ...answers, [q.id]: value });
        return (
          <div className="field" key={q.id}>
            <label>Q{questionNumbers.get(q.id) || 1}: <RichText text={q.label} /> {q.required === false ? <span className="hint">(optional)</span> : <span className="req">*</span>}</label>
            {q.description && <div className="hint" style={{ whiteSpace: "pre-wrap" }}>{q.description}</div>}
            {type === "paragraph" ? (
              <textarea placeholder="Your answer..." value={val} onChange={(e) => update(e.target.value)} />
            ) : type === "short_answer" || type === "number" || type === "date" ? (
              <input
                type={type === "short_answer" ? "text" : type}
                placeholder={type === "short_answer" ? "Your answer..." : undefined}
                value={val}
                onChange={(e) => update(e.target.value)}
              />
            ) : type === "dropdown" ? (
              <select value={val} onChange={(e) => update(e.target.value)}>
                <option value="">Select an answer</option>
                {options.map((option, index) => <option key={index} value={option}>{option}</option>)}
              </select>
            ) : (
              <div>
                {options.map((option, index) => {
                  const checked = type === "checkboxes" ? val.includes(option) : val === option;
                  return (
                    <label key={index} style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8, fontWeight: 400 }}>
                      <input
                        type={type === "checkboxes" ? "checkbox" : "radio"}
                        name={q.id}
                        checked={checked}
                        onChange={(e) => {
                          if (type === "checkboxes") {
                            update(e.target.checked ? [...val, option] : val.filter((item) => item !== option));
                          } else {
                            update(option);
                          }
                        }}
                      />
                      {option}
                    </label>
                  );
                })}
              </div>
            )}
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

export default function Page() {
  const { authUser, openProfile, fetchMe, settings, updateSettings } = useSite();
  const [view, setView] = useState("landing"); // landing | age-gate | apply
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [postings, setPostings] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState(null);
  const [posting, setPosting] = useState(null);
  const [blacklisted, setBlacklisted] = useState(false);
  const [section, setSection] = useState(0);
  const [answers, setAnswers] = useState({});

  if (!authUser) {
    return (
      <div className="mh-subpage careers-subpage">
        <div className="hero">
          <h1>Careers</h1>
          <p>Join the Migros Corporation Staff Team.</p>
        </div>
        <div className="auth-required">
          <p className="auth-hint">You need to sign in to view open positions and apply.</p>
          <button className="btn btn-amber btn-block" onClick={openProfile}>Sign in or create an account</button>
          <Link href="/" className="btn btn-ghost btn-block" style={{ marginTop: 10 }}>Return home</Link>
        </div>
      </div>
    );
  }

  if (!settings?.acknowledgedAge) {
    async function acknowledgeAge() {
      try {
        await updateSettings({ acknowledgedAge: true });
        setView("landing");
      } catch {
        alert("Couldn't save your confirmation. Please try again.");
      }
    }

    return (
      <div className="mh-subpage careers-subpage">
        <div className="form-card">
          <div className="form-card-head">
            <h2>Age Confirmation</h2>
            <p>Before viewing careers, please confirm you meet Discord's minimum age requirement.</p>
          </div>
          <div className="form-card-body">
            <div className="field-sm" style={{ marginBottom: 18 }}>
              <label style={{ display: "flex", alignItems: "start", gap: 10, fontWeight: 400 }}>
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(e) => setAgeConfirmed(e.target.checked)}
                  style={{ marginTop: 3 }}
                />
                <span>
                  I confirm I am at least 13 years old.<br />
                  <span className="hint" style={{ fontWeight: 400, fontSize: "0.9em", color: "var(--muted)" }}>
                    Discord's Terms of Service require users to be at least 13 years old. You must be 13+ to apply for staff positions at Migros Corporation.
                  </span>
                </span>
              </label>
            </div>
            <button className="btn btn-primary btn-block" disabled={!ageConfirmed} onClick={acknowledgeAge}>
              I understand & continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  useEffect(() => { fetchPostings(); }, []);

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

  return (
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
          openProfile={openProfile}
          onBack={() => setView("landing")}
          onSubmit={submitApplication}
        />
      )}
    </>
  );
}