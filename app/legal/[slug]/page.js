import Link from "next/link";
import { notFound } from "next/navigation";
import { PAGES, STORAGE, LEGAL_LINKS } from "@/lib/legal";
import { CookieSettingsButton } from "@/components/CookieNotice";

export function generateMetadata({ params }) {
  return { title: `${PAGES[params.slug]?.title || "Legal"} | Migros Gateway` };
}

export default function LegalPage({ params }) {
  if (!Object.hasOwn(PAGES, params.slug)) notFound();
  const page = PAGES[params.slug];
  return (
    <main className="mh-subpage legal-subpage">
      <div className="legal-page">
      <h1>{page.title}</h1>
      <p>Last updated: 01.01.2027</p>
      {page.sections.map(([heading, paragraphs]) => (
        <section key={heading}>
          <h2>{heading}</h2>
          {paragraphs.map((t) => <p key={t}>{t}</p>)}
        </section>
      ))}
      {params.slug === "cookies" && (
        <section>
          <div className="legal-table">
            <table>
              <thead><tr><th>Name</th><th>Type</th><th>Purpose</th><th>Duration</th></tr></thead>
              <tbody>{STORAGE.map((row) => <tr key={row[0]}>{row.map((c) => <td key={c}>{c}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <CookieSettingsButton />
        </section>
      )}
      <nav aria-label="Legal pages">
        {LEGAL_LINKS.map((l) => <Link key={l.slug} href={`/legal/${l.slug}`}>{l.title}</Link>)}
        <Link href="/">Home</Link>
      </nav>
      </div>
    </main>
  );
}