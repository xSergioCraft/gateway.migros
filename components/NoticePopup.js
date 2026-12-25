"use client";

export function NoticePopup({ notice, count = 1, onAcknowledge, busy, error }) {
  if (!notice) return null;

  return (
    <div className="settings-overlay notice-overlay">
      <section key={notice.id} className="notice-modal" role="alertdialog" aria-modal="true"
        aria-labelledby="notice-popup-title" aria-describedby="notice-popup-message">
        <header className="notice-head">
          <div className="notice-icon" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.7 21a2 2 0 0 1-3.4 0" />
            </svg>
          </div>
          <span className="notice-eyebrow">Migros Corporation</span>
          <h3 id="notice-popup-title">{notice.title}</h3>
          {count > 1 && <span className="notice-count">{count} unread notices</span>}
        </header>

        <div className="notice-body">
          <p id="notice-popup-message" className="notice-message">{notice.message}</p>
        </div>

        <footer className="notice-foot">
          {error && <p className="notice-error" role="alert">{error}</p>}
          <button className="notice-btn" onClick={onAcknowledge} disabled={busy} autoFocus>
            {busy ? "Saving..." : count > 1 ? "Got it, next" : "Got it"}
          </button>
        </footer>
      </section>
    </div>
  );
}