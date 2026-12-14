"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSite } from "@/components/SiteShell";
import { LoadingStage } from "./LoadingStage";
import { useProgressDriver } from "./useProgressDriver";

// The header logo, if there is one on this page. The "fly" transition lands on it.
function flyTarget() {
  const el = document.querySelector(".mh-header .mh-brand-mark, .topbar .brand-mark");
  return el ? el.getBoundingClientRect() : null;
}

// Mounted once in the root layout. Whether it runs at all this visit is decided
// before React loads, by the inline script in layout.js (it sets
// <html data-ls="on|skip">), so there is never a flash of the site first.
export default function LoadingScreen({ config }) {
  const { authLoading } = useSite();
  const [phase, setPhase] = useState("loading"); // loading | leaving | done
  const [running, setRunning] = useState(false);
  const [reduced, setReduced] = useState(false);
  const signals = useRef({ load: false, fonts: false, media: false });
  const authDone = useRef(false);
  authDone.current = !authLoading;

  useEffect(() => {
    const el = document.documentElement;
    if (!config.enabled || el.dataset.ls !== "on") {
      setPhase("done");
      return undefined;
    }
    setReduced(
      el.dataset.motion === "reduced" || !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    );

    const s = signals.current;
    const onLoad = () => { s.load = true; };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });
    (document.fonts?.ready || Promise.resolve()).then(() => { s.fonts = true; }, () => { s.fonts = true; });

    // Slow third-party assets (fonts, a big background) must never hold the site hostage.
    const patience = setTimeout(() => { s.load = s.fonts = s.media = true; }, 6000);
    setRunning(true);
    return () => {
      clearTimeout(patience);
      window.removeEventListener("load", onLoad);
    };
  }, [config.enabled]);

  const getReal = useCallback(() => {
    const s = signals.current;
    return ((s.load ? 1 : 0) + (s.fonts ? 1 : 0) + (s.media ? 1 : 0) + (authDone.current ? 1 : 0)) / 4;
  }, []);

  const { progress, ready, skippable, skip } = useProgressDriver({
    running,
    minMs: config.minSeconds * 1000,
    maxMs: config.maxSeconds * 1000,
    getReal,
    onFinish: () => setPhase("leaving"),
  });

  const finishNow = useCallback(() => {
    if (phase === "loading") skip();
  }, [phase, skip]);

  useEffect(() => {
    if (phase !== "loading" || !config.allowSkip) return undefined;
    const onKey = (e) => { if (e.key === "Escape") finishNow(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, config.allowSkip, finishNow]);

  const onLeft = useCallback(() => {
    document.documentElement.dataset.ls = "done";
    setPhase("done");
  }, []);

  if (phase === "done") return null;

  return (
    <LoadingStage
      config={config}
      progress={progress}
      ready={ready}
      phase={phase}
      skippable={skippable}
      onSkip={finishNow}
      onLeft={onLeft}
      onMediaReady={() => { signals.current.media = true; }}
      getFlyTarget={flyTarget}
      reducedMotion={reduced}
    />
  );
}
