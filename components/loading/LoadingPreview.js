"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoadingStage } from "./LoadingStage";
import { useProgressDriver } from "./useProgressDriver";

const SIZES = {
  desktop: { w: 1280, h: 800 },
  phone: { w: 390, h: 780 },
};

const allDone = () => 1;

function MockSite({ w, h, scale, phone }) {
  return (
    <div className="lse-mock" aria-hidden="true">
      <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "0 0" }}>
        <div className="lse-mock-head">
          <div className="lse-mock-mark">
            <svg viewBox="0 0 32 32">
              <path d="M8 23V10l8 8 8-8v13" fill="none" stroke="#1c0e03" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="lse-mock-line" style={{ width: 70 }} />
          <div style={{ flex: 1 }} />
          {!phone && (
            <>
              <div className="lse-mock-line" style={{ width: 60 }} />
              <div className="lse-mock-line" style={{ width: 60 }} />
              <div className="lse-mock-line" style={{ width: 60 }} />
            </>
          )}
        </div>
        <div className="lse-mock-hero">
          <div className="big" style={{ width: phone ? "90%" : "62%" }} />
          <div className="mid" />
          <div className="btn" />
        </div>
        <div className="lse-mock-cards" style={{ gridTemplateColumns: phone ? "1fr" : "repeat(3,1fr)" }}>
          <div />
          <div />
          {!phone && <div />}
        </div>
      </div>
    </div>
  );
}

// Live preview used in the staff editor. It runs the very same stage the
// visitors see, scaled down, against a stand-in page so the exit transition
// has something to reveal. Editing any setting updates it instantly.
export function LoadingPreview({ config, onFullscreen }) {
  const [device, setDevice] = useState("desktop");
  const [loop, setLoop] = useState(true);
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState("loading");
  const frameRef = useRef(null);
  const [frameW, setFrameW] = useState(440);

  const { w, h } = SIZES[device];
  const scale = frameW / w;

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;
    const measure = () => setFrameW(el.clientWidth || 440);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [device]);

  const minS = Math.min(config.minSeconds, 6);
  const { progress, ready, skippable, skip } = useProgressDriver({
    running: phase === "loading",
    minMs: minS * 1000,
    maxMs: (minS + 4) * 1000,
    getReal: allDone,
    onFinish: () => setPhase("leaving"),
    runKey: run,
  });

  const replay = useCallback(() => {
    setRun((r) => r + 1);
    setPhase("loading");
  }, []);

  // After the exit transition, show the "site" for a moment, then play again.
  const onLeft = useCallback(() => setPhase("done"), []);
  useEffect(() => {
    if (phase !== "done" || !loop) return undefined;
    const id = setTimeout(replay, 2200);
    return () => clearTimeout(id);
  }, [phase, loop, replay]);

  // Switching device or transition restarts so the change is visible straight away.
  useEffect(() => { replay(); }, [device, config.transition, config.background.type]); // eslint-disable-line react-hooks/exhaustive-deps

  const getFlyTarget = useCallback(() => {
    const el = frameRef.current && frameRef.current.querySelector(".lse-mock-mark");
    return el ? el.getBoundingClientRect() : null;
  }, []);

  return (
    <div>
      <div className="lse-preview-tools" style={{ marginBottom: 10 }}>
        <div className="seg" role="group" aria-label="Preview device">
          <button type="button" className={device === "desktop" ? "active" : ""} onClick={() => setDevice("desktop")}>Desktop</button>
          <button type="button" className={device === "phone" ? "active" : ""} onClick={() => setDevice("phone")}>Phone</button>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={replay}>↻ Replay</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onFullscreen}>⛶ Full screen</button>
        <label className="lse-check" style={{ margin: "0 0 0 auto" }}>
          <input type="checkbox" checked={loop} onChange={(e) => setLoop(e.target.checked)} />
          Auto-replay
        </label>
      </div>

      <div className={"lse-previewbox" + (device === "phone" ? " is-phone" : "")} ref={frameRef} style={{ height: h * scale }}>
        <MockSite w={w} h={h} scale={scale} phone={device === "phone"} />
        {phase !== "done" && (
          <LoadingStage
            key={run}
            contained
            width={w}
            height={h}
            scale={scale}
            config={config}
            progress={progress}
            ready={ready}
            phase={phase}
            skippable={skippable}
            onSkip={skip}
            onLeft={onLeft}
            getFlyTarget={getFlyTarget}
          />
        )}
      </div>
    </div>
  );
}

// The real thing, full screen, for staff to see exactly what visitors will.
export function FullscreenPreview({ config, onClose }) {
  const [phase, setPhase] = useState("loading");
  const { progress, ready, skippable, skip } = useProgressDriver({
    running: phase === "loading",
    minMs: config.minSeconds * 1000,
    maxMs: config.maxSeconds * 1000,
    getReal: allDone,
    onFinish: () => setPhase("leaving"),
  });

  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const getFlyTarget = useCallback(() => {
    const el = document.querySelector(".mh-header .mh-brand-mark, .topbar .brand-mark");
    return el ? el.getBoundingClientRect() : null;
  }, []);

  return (
    <>
      <LoadingStage
        preview
        config={{ ...config, allowSkip: true }}
        progress={progress}
        ready={ready}
        phase={phase}
        skippable={skippable}
        onSkip={skip}
        onLeft={onClose}
        getFlyTarget={getFlyTarget}
      />
      <button type="button" className="lse-full-close" onClick={onClose}>✕ Close preview (Esc)</button>
    </>
  );
}
