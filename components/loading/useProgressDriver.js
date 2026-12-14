"use client";

import { useEffect, useRef, useState } from "react";

// Smoothly drives a 0..1 progress value.
//  - never finishes before `minMs`, so the notes can be read and the logo
//    animation plays out,
//  - never runs ahead of `getReal()` (0..1, how much of the real work is done),
//  - always finishes by `maxMs`, even if something never reports in.
// `skip()` jumps to the end quickly. `onFinish` fires once, after a short
// "ready" beat where the status line says the welcome text.
export function useProgressDriver({ running, minMs, maxMs, getReal, onFinish, readyHoldMs = 600, runKey = 0 }) {
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [skippable, setSkippable] = useState(false);
  const skipRef = useRef(() => {});
  const cb = useRef({ getReal, onFinish });
  cb.current = { getReal, onFinish };

  useEffect(() => {
    if (!running) return undefined;
    setProgress(0);
    setReady(false);
    setSkippable(false);

    let dead = false;
    let finishing = false;
    let forced = false;
    let canSkip = false;
    let raf = 0;
    let holdTimer = 0;
    let p = 0;
    let shown = 0;
    const start = performance.now();
    let last = start;

    function finish() {
      if (finishing || dead) return;
      finishing = true;
      p = 1;
      setProgress(1);
      setReady(true);
      holdTimer = setTimeout(() => {
        if (!dead) cb.current.onFinish();
      }, readyHoldMs);
    }

    skipRef.current = () => {
      forced = true;
    };

    function frame(now) {
      if (dead) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const elapsed = now - start;

      if (!canSkip && elapsed > 1500) {
        canSkip = true;
        setSkippable(true);
      }

      if (!finishing) {
        const real = Math.min(1, Math.max(0, cb.current.getReal()));
        const tf = Math.min(1, elapsed / minMs);
        const timed = 0.5 - Math.cos(Math.PI * tf) / 2; // ease in-out
        const target = forced ? 1 : Math.min(real, timed);
        p += (target - p) * (1 - Math.exp(-dt * (forced ? 16 : 7)));

        const q = Math.round(p * 100) / 100;
        if (q !== shown) {
          shown = q;
          setProgress(q);
        }
        if ((target >= 1 && p > 0.995) || elapsed >= maxMs) finish();
      }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    // rAF is paused in background tabs; this keeps the maximum honest.
    const safety = setTimeout(finish, maxMs + 400);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(holdTimer);
      clearTimeout(safety);
    };
  }, [running, minMs, maxMs, readyHoldMs, runKey]);

  return { progress, ready, skippable, skip: () => skipRef.current() };
}
