"use client";

import { LEGAL_LINKS } from "@/lib/legal";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { Icon, BrandMark } from "@/components/HomeParts";
import { isUpcoming } from "@/lib/postings";

const DEPARTMENTS = [

  { icon: "briefcase", name: "Store Colleague", text: "Handles daily store operations, assists customers and ensures shelves are stocked and organized." },

  { icon: "briefcase", name: "Security Guard", text: "Maintains store safety, prevents disruptive behavior and ensures a secure environment for customers and staff." },

  { icon: "briefcase", name: "Supervision Team", text: "Oversees staff performance, monitors daily operations and ensures employees follow company standards." },

  { icon: "briefcase", name: "Corporate Team", text: "Manages corporate affairs, company policies and administrative operations to support the corporation." },

  { icon: "briefcase", name: "Development Team", text: "Creates, maintains and improves the corporation's games, systems and technological projects." },

  { icon: "briefcase", name: "Ownership Team", text: "Oversees the corporation's leadership, makes major decisions and guides its long-term vision and growth." }

];

/* ---------- Migros Rush (60 second mini-game) ---------- */

const GOOD_ICONS = ["apple", "bottle", "box", "bread", "basket"];
const ROUND_SECONDS = 60;
const RUNS_KEY = "migros_rush_runs";

// What the board shows before anyone presses play.
const EXAMPLE_CELLS = [
  { kind: "good", icon: "apple" },
  { kind: "good", icon: "bottle" },
  { kind: "" },
  { kind: "bad", icon: "x" },
  { kind: "good", icon: "bread", hot: true },
  { kind: "good", icon: "box" },
];

function randomCells() {
  return Array.from({ length: 6 }, () => {
    const r = Math.random();
    if (r < 0.38) return { kind: "" };
    if (r < 0.8) return { kind: "good", icon: GOOD_ICONS[Math.floor(Math.random() * GOOD_ICONS.length)] };
    return { kind: "bad", icon: "x" };
  });
}

function MigrosRush() {
  const [phase, setPhase] = useState("idle"); // idle | playing | over
  const [cells, setCells] = useState(EXAMPLE_CELLS);
  const [score, setScore] = useState(620);
  const [combo, setCombo] = useState(1.5);
  const [secondsLeft, setSecondsLeft] = useState(18);
  const [runs, setRuns] = useState([]);
  const [showBoard, setShowBoard] = useState(false);
  const [lastPoints, setLastPoints] = useState(null);

  // The interval callbacks read these instead of state so they never see stale values.
  const scoreRef = useRef(0);
  const comboRef = useRef(1);
  const endAtRef = useRef(0);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(RUNS_KEY) || "[]");
      if (Array.isArray(saved)) setRuns(saved.filter((n) => Number.isFinite(n)).slice(0, 5));
    } catch {}
  }, []);

  useEffect(() => {
    if (phase !== "playing") return undefined;

    const tick = setInterval(() => {
      const left = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left <= 0) finish();
    }, 200);
    const spawn = setInterval(() => setCells(randomCells()), 850);

    function finish() {
      clearInterval(tick);
      clearInterval(spawn);
      const final = scoreRef.current;
      setCells(Array.from({ length: 6 }, () => ({ kind: "" })));
      setLastPoints(final);
      setPhase("over");
      setRuns((prev) => {
        const next = [...prev, final].sort((a, b) => b - a).slice(0, 5);
        try { localStorage.setItem(RUNS_KEY, JSON.stringify(next)); } catch {}
        return next;
      });
    }

    return () => {
      clearInterval(tick);
      clearInterval(spawn);
    };
  }, [phase]);

  function start() {
    scoreRef.current = 0;
    comboRef.current = 1;
    endAtRef.current = Date.now() + ROUND_SECONDS * 1000;
    setScore(0);
    setCombo(1);
    setSecondsLeft(ROUND_SECONDS);
    setCells(randomCells());
    setLastPoints(null);
    setShowBoard(false);
    setPhase("playing");
  }

  function pick(i) {
    if (phase !== "playing") return;
    const cell = cells[i];
    if (!cell.kind) return;
    if (cell.kind === "good") {
      scoreRef.current += Math.round(10 * comboRef.current);
      comboRef.current = Math.min(3, comboRef.current + 0.25);
    } else {
      scoreRef.current = Math.max(0, scoreRef.current - 20);
      comboRef.current = 1;
    }
    setScore(scoreRef.current);
    setCombo(comboRef.current);
    setCells((cs) => cs.map((c, j) => (j === i ? { kind: "" } : c)));
  }

  const hint =
    phase === "playing" ? "Tap fresh stock, skip spoiled"
    : phase === "over" ? `Round over · final score ${lastPoints}`
    : "Example round · press play";

  return (
    <div className="mh-feature-card">
      <div className="mh-feature-copy">
        <span className="mh-eyebrow"><Icon name="gamepad" />Migros Games</span>
        <h2>60 seconds. One fresh run.</h2>
        <p>
          Migros Rush is a quick warm-up between shifts. Grab fresh stock, dodge spoiled items, keep your combo going
          and beat your best score.
        </p>
        <div className="mh-feature-actions">
          <button type="button" className="mh-btn mh-btn-solid mh-btn-sm" onClick={start} disabled={phase === "playing"}>
            <Icon name="gamepad" />{phase === "playing" ? "Playing…" : phase === "over" ? "Play again" : "Play Migros Rush"}
          </button>
          <button
            type="button"
            className="mh-btn mh-btn-outline mh-btn-sm"
            aria-expanded={showBoard}
            onClick={() => setShowBoard((v) => !v)}
          >
            <Icon name="trophy" />Leaderboard
          </button>
        </div>
        <div className="mh-feature-meta">
          <span><Icon name="clock" />60 second rounds</span>
          <span><Icon name="apple" />Combo up to x3</span>
          <span><Icon name="trophy" />Best runs saved on this device</span>
        </div>
      </div>

      <div className="mh-game">
        <div className="mh-game-panel">
          <div className="mh-stats">
            <div className="mh-stat"><small>Score</small><b>{score}</b></div>
            <div className="mh-stat"><small>Time</small><b>{secondsLeft}s</b></div>
            <div className="mh-stat"><small>Combo</small><b>x{combo.toFixed(2)}</b></div>
          </div>
          <div className="mh-board">
            {cells.map((c, i) => (
              <button
                key={i}
                type="button"
                className={"mh-cell" + (c.kind ? " " + c.kind : " empty") + (c.hot ? " hot" : "")}
                disabled={phase !== "playing"}
                aria-label={c.kind === "good" ? "Fresh item" : c.kind === "bad" ? "Spoiled item" : "Empty shelf"}
                onClick={() => pick(i)}
              >
                {c.kind ? <Icon name={c.icon} /> : null}
              </button>
            ))}
          </div>
          <div className="mh-hint">{hint}</div>

          {showBoard && (
            <div className="mh-lb">
              <h3><Icon name="trophy" />Your best runs</h3>
              <ol>
                {runs.length === 0 && <li><span>No runs yet</span><b>–</b></li>}
                {runs.map((s, i) => (
                  <li key={i}><span>#{i + 1}</span><b>{s}</b></li>
                ))}
              </ol>
              <p>Scores are kept in this browser only.</p>
              <button type="button" className="mh-btn mh-btn-outline mh-btn-sm" onClick={() => setShowBoard(false)}>
                Back to game
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

export default function HomePage() {
  const { authUser, openProfile } = useSite();
  const [postings, setPostings] = useState([]);
  const [, setTick] = useState(0);

  useEffect(() => {
    fetch("/api/postings")
      .then((res) => res.json())
      .then((data) => setPostings(data.postings || []))
      .catch(() => {});
    // Re-check every second so the badge appears as soon as a scheduled form opens.
    const timer = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const hiring = postings.some((job) => !isUpcoming(job));

  return (
    <div className="mh-page">
      <section className="mh-hero">
        <div className="mh-wrap">
          {hiring && <Link href="/careers" className="mh-pill"><Icon name="store" />Now hiring</Link>}
          <h1>Your Local Market, Every Day<span className="mh-dot">.</span></h1>
          <p className="mh-lede">
            Fresh groceries, trusted brands and a friendly community, all in one supermarket roleplay on Roblox.
          </p>
          <div className="mh-hero-actions">
            <Link href="/careers" className="mh-btn mh-btn-solid">Join Our Team <Icon name="arrow" /></Link>
            <Link href="/schedule" className="mh-btn mh-btn-ghost">View Sessions <Icon name="arrow" /></Link>
          </div>
        </div>
      </section>

      <section className="mh-quick" aria-label="Quick links">
        <div className="mh-wrap">
          <div className="mh-quick-grid">
            <a href="#departments" className="mh-quick-item">
              <div><strong>Departments</strong><span className="mh-d">Explore the teams keeping Migros running</span></div>
              <Icon name="arrow" />
            </a>
            <Link href="/schedule" className="mh-quick-item">
              <div><strong>Sessions</strong><span className="mh-d">Join scheduled shifts and community events</span></div>
              <Icon name="arrow" />
            </Link>
            <Link href="/careers" className="mh-quick-item">
              <div><strong>Careers</strong><span className="mh-d">Apply to join the Migros staff team</span></div>
              <Icon name="arrow" />
            </Link>
            <button type="button" className="mh-quick-item" onClick={openProfile}>
              <div>
                <strong>{authUser ? "Your account" : "Sign in"}</strong>
                <span className="mh-d">{authUser ? "Applications, LOA and settings" : "Track applications and sign up for sessions"}</span>
              </div>
              <Icon name="arrow" />
            </button>
          </div>
        </div>
      </section>

      <section className="mh-feature">
        <div className="mh-wrap">
          <MigrosRush />
        </div>
      </section>

      <section className="mh-offer" id="departments">
        <div className="mh-wrap">
          <div className="mh-offer-head">
            <span className="mh-pill"><Icon name="store" />What we offer</span>
            <h2>6 departments, one local market.</h2>
          </div>
          <div className="mh-dept-grid">
            {DEPARTMENTS.map((d) => (
              <article className="mh-dept" key={d.name}>
                <div className="mh-ico"><Icon name={d.icon} /></div>
                <h3>{d.name}</h3>
                <p>{d.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <div className="mh-footer" role="contentinfo">
        <div className="mh-wrap mh-foot-grid">
          <div>
            <Link href="/" className="mh-brand" aria-label="Migros Corporation home">
              <BrandMark />
              <span className="mh-brand-text">
                <span className="mh-brand-name" style={{ color: "var(--mh-fg)" }}>Migros Corporation</span>
                <span className="mh-brand-sub">Your local market, every day</span>
              </span>
            </Link>
            <p>A community-focused Roblox supermarket with fresh groceries and friendly service every day of the week.</p>
          </div>
          <nav className="mh-foot-col" aria-label="Footer">
            <h4>Explore</h4>
            <ul>
              <li><Link href="/schedule">Sessions</Link></li>
              <li><Link href="/careers">Careers</Link></li>
              <li><a href="#departments">Departments</a></li>
            </ul>
          </nav>
          <nav className="mh-foot-col" aria-label="Legal">
            <h4>Legal</h4>
            <ul>
              {LEGAL_LINKS.map((l) => (
                <li key={l.slug}><Link href={`/legal/${l.slug}`}>{l.title}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="mh-legal">
          <div className="mh-wrap">
            Migros Corporation is a Roblox Shopping Community and is not affiliated with, endorsed by, or connected to
            Migros Corporation SA or any real retail company.
          </div>
        </div>
      </div>
    </div>
  );
}