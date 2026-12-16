"use client";

import { Component } from "react";

// If a window (settings, account panel...) crashes, show a message with a way
// out instead of freezing the whole site with dead buttons.
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error("UI crashed:", error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="settings-overlay" onMouseDown={(e) => e.target === e.currentTarget && this.props.onClose?.()}>
        <div className="settings-modal" style={{ maxWidth: 420 }} role="alertdialog">
          <div className="settings-head">
            <h3>Something went wrong</h3>
            <button className="settings-close" onClick={this.props.onClose} aria-label="Close">×</button>
          </div>
          <div className="settings-body">
            <p style={{ marginTop: 0 }}>This window crashed, but the rest of the site is fine. Reload the page and try again.</p>
            <p className="auth-hint" style={{ wordBreak: "break-word" }}>{String(this.state.error?.message || this.state.error)}</p>
            <button className="btn btn-amber btn-sm" onClick={() => window.location.reload()}>Reload</button>{" "}
            <button className="btn btn-ghost btn-sm" onClick={this.props.onClose}>Close</button>
          </div>
        </div>
      </div>
    );
  }
}
