"use client";

import { LEGAL_LINKS } from "@/lib/legal";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSite } from "@/components/SiteShell";
import { Icon, BrandMark } from "@/components/HomeParts";
import { isUpcoming } from "@/lib/postings";

const DEPARTMENTS = [
  { icon: "basket", name: "Store Colleague", text: "Run the floor, welcome shoppers and keep every aisle ready." },
  { icon: "shield", name: "Security Guard", text: "Protect the community and help everyone have a safe visit." },
  { icon: "users", name: "Supervision Team", text: "Lead shifts, support colleagues and maintain daily standards." },
  { icon: "building", name: "Corporate Team", text: "Shape policy and keep the corporation moving with purpose." },
  { icon: "code", name: "Development Team", text: "Build, test and improve the systems behind the experience." },
  { icon: "crown", name: "Ownership Team", text: "Guide the vision and make decisions for the community." }
];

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
          <div className="mh-hero-copy">
            {hiring && <Link href="/careers" className="mh-pill"><span className="mh-status-dot"></span>Positions open</Link>}
            <h1>Your local market.<br /><span>Every day.</span></h1>
            <p className="mh-lede">
              Fresh groceries, trusted brands and a friendly community, all in one supermarket roleplay on Roblox.
            </p>
            <div className="mh-hero-actions">
              <Link href="/careers" className="mh-btn mh-btn-solid">Join our team <Icon name="arrow" /></Link>
              <Link href="/schedule" className="mh-btn mh-btn-ghost">View sessions <Icon name="calendar" /></Link>
            </div>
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
          <div className="mh-feature-copy">
            <span className="mh-kicker">Built for the community</span>
            <h2>A place to play,<br />work and belong.</h2>
            <p>From opening shifts to weekend events, Migros brings people together through a welcoming roleplay experience.</p>
            <Link href="/schedule" className="mh-text-link">Explore upcoming sessions <Icon name="arrow" /></Link>
          </div>
          <div className="mh-feature-grid">
            <article>
              <Icon name="calendar" />
              <span>01</span>
              <h3>Scheduled sessions</h3>
              <p>Know what is happening and where to be.</p>
            </article>
            <article>
              <Icon name="briefcase" />
              <span>02</span>
              <h3>Clear applications</h3>
              <p>Find a role and follow every step with confidence.</p>
            </article>
            <article>
              <Icon name="users" />
              <span>03</span>
              <h3>Real teamwork</h3>
              <p>Collaborate with a community that knows your name.</p>
            </article>
          </div>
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