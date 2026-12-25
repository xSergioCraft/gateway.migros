"use client";

export function NoticePopup({ notice, onAcknowledge, busy, error }) {
  if (!notice) return null;

  return (
    <div className="settings-overlay notice-overlay">
      <section className="settings-modal notice-modal" role="dialog" aria-modal="true" aria-labelledby="notice-popup-title">
        <div className="settings-head">
          <div>
            <h3 id="notice-popup-title">{notice.title}</h3>
            <span className="settings-sub">Notice from Migros Corporation</span>
          </div>
        </div>
        <div className="settings-body">
          <p className="notice-message">{notice.message}</p>
          {error && <p className="auth-hint" role="alert">{error}</p>}
          <button className="btn btn-primary" onClick={onAcknowledge} disabled={busy}>
            {busy ? "Saving..." : "Okay"}
          </button>
        </div>
      </section>
    </div>
  );
}
