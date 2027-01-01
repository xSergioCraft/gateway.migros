"use client";

// Only necessary storage is used, so this informs instead of asking for consent.
// If analytics or ads are ever added: add accept/reject here, load them only after
// "accept", and bump VERSION so everyone is asked.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { STORAGE } from "@/lib/legal";

const KEY = "migros_cookie_notice";
const VERSION = "1";
const OPEN = "migros:cookie-settings";

export function CookieSettingsButton() {
  return (
    <button type="button" className="cookie-btn" onClick={() => window.dispatchEvent(new Event(OPEN))}>
      Cookie settings
    </button>
  );
}

export default function CookieNotice() {
  const [show, setShow] = useState(false);
  const dialog = useRef(null);

  useEffect(() => {
    try { setShow(localStorage.getItem(KEY) !== VERSION); } catch { setShow(true); }
    const open = () => { if (!dialog.current.open) dialog.current.showModal(); };
    const sync = (e) => { if (e.key === KEY) setShow(e.newValue !== VERSION); };
    window.addEventListener(OPEN, open);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(OPEN, open); window.removeEventListener("storage", sync); };
  }, []);

  function save() {
    try { localStorage.setItem(KEY, VERSION); } catch {}
    setShow(false);
    dialog.current.close();
  }

  return (
    <>
      {show && (
        <aside className="cookie-box cookie-banner" aria-label="Cookie notice">
          <p>We only use the cookies and browser storage needed to run Migros Gateway. No analytics or advertising. <Link href="/legal/cookies">Cookie Policy</Link></p>
          <div>
            <button type="button" className="cookie-btn primary" onClick={save}>Got it</button>
            <CookieSettingsButton />
          </div>
        </aside>
      )}
      <dialog ref={dialog} className="cookie-box cookie-dialog" aria-label="Cookie settings">
        <h2>Cookie settings</h2>
        <p><strong>Necessary and functional: always on.</strong> There are no optional cookies to turn off.</p>
        <ul>{STORAGE.map(([name, , purpose]) => <li key={name}><code>{name}</code>: {purpose}</li>)}</ul>
        <button type="button" className="cookie-btn primary" onClick={save}>Save and close</button>
      </dialog>
    </>
  );
}
