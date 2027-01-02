import Link from "next/link";
import { LEGAL_LINKS } from "@/lib/legal";
import { BrandMark } from "@/components/HomeParts";

// Same footer on every page (rendered once by app/layout.js).
export default function SiteFooter() {
  return (
    <div className="mh-page mh-shell-footer">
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
              <li><Link href="/#departments">Departments</Link></li>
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