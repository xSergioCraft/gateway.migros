"use client";

import { LEGAL_LINKS } from "@/lib/legal";
import { useEffect, useState } from "react";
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