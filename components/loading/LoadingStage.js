"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/HomeParts";
import { Snowfall } from "@/components/Snowfall";
import { MESSAGE_KINDS, colorForPreviewLuminance } from "@/lib/loadingScreen";
import { runTransition } from "./transitions";

// Purely visual: given a config and a progress value it draws the loading
// screen and plays the exit transition. It knows nothing about *what* is
// loading, so the real site loader and the staff preview share it.

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const rgba = (h, a) => {
  const [r, g, b] = hexToRgb(h);
  return `rgba(${r},${g},${b},${a})`;
};

// [icon, left %, size px, duration s, delay s]
const FLOATERS = [
  ["apple", 6, 38, 19, 0],
  ["bread", 17, 30, 24, 7],
  ["basket", 29, 44, 21, 12],
  ["bottle", 41, 28, 26, 3],
  ["gift", 53, 34, 22, 15],
  ["box", 64, 40, 25, 9],
  ["cup", 75, 30, 20, 5],
  ["apple", 84, 46, 27, 13],
  ["bread", 92, 28, 23, 2],
  ["basket", 47, 26, 29, 18],
];

const KIND_ICON = {
  sparkle: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15z" />,
  bulb: <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V17h6v-.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />,
  info: (<><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>),
  calendar: (<><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>),
};

function KindIcon({ name }) {
  return (
    <svg className="ls-kind-ico" viewBox="0 0 24 24" aria-hidden="true">
      {KIND_ICON[name] || KIND_ICON.info}
    </svg>
  );
}

export function Logo({ url, animation = "float", isStatic = false }) {
  const uid = useId().replace(/:/g, "");
  return (
    <div className={"ls-logo" + (isStatic ? " is-static" : "")} data-anim={animation}>
      <div className="ls-logo-glow" />
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ls-logo-img" src={url} alt="" draggable={false} />
      ) : (
        <svg className="ls-logo-svg" viewBox="0 0 32 32" aria-hidden="true">
          <defs>
            <clipPath id={"lsc" + uid}>
              <rect width="32" height="32" rx="9" />
            </clipPath>
          </defs>
          <rect className="ls-tile" width="32" height="32" rx="9" />
          <g clipPath={`url(#lsc${uid})`}>
            <rect className="ls-shine" x="-14" y="-4" width="9" height="40" />
          </g>
          <path className="ls-m" d="M8 23V10l8 8 8-8v13" fill="none" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

function Background({ bg, reduced, onMediaReady, winterTheme }) {
  const wantsImage = bg.type === "image" && bg.imageUrl;
  const wantsVideo = bg.type === "video" && bg.videoUrl && !reduced;
  const readyRef = useRef(false);
  const ready = () => {
    if (readyRef.current) return;
    readyRef.current = true;
    onMediaReady && onMediaReady();
  };

  useEffect(() => {
    if (!wantsImage && !wantsVideo) ready();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsImage, wantsVideo]);

  const media = wantsImage || wantsVideo;
  return (
    <div className="ls-bg" aria-hidden="true">
      {/* The animated Migros background is always underneath, so a slow or broken file never leaves a blank screen. */}
      {!media && (
        <>
          <div className="ls-blob b1" />
          <div className="ls-blob b2" />
          <div className="ls-grid" />
          {FLOATERS.map(([icon, left, size, dur, delay], i) => (
            <span
              key={i}
              className="ls-floater"
              style={{ left: left + "%", fontSize: size, animationDuration: dur + "s", animationDelay: -delay + "s" }}
            >
              <Icon name={icon} />
            </span>
          ))}
        </>
      )}
      {wantsImage && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="ls-bg-media" src={bg.imageUrl} alt="" onLoad={ready} onError={ready} />
      )}
      {wantsVideo && (
        <video
          className="ls-bg-media"
          src={bg.videoUrl}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          onLoadedData={ready}
          onError={ready}
        />
      )}
      {media && <div className="ls-bg-shade" />}
      {winterTheme && <Snowfall className="ls-snow" />}
      <div className="ls-vignette" />
    </div>
  );
}

function Owners({ owners }) {
  const people = owners.people;
  if (!owners.show || people.length === 0) return <div />;
  const names = people.map((p) => p.name);
  const label =
    names.length <= 3
      ? names.length === 1
        ? names[0]
        : names.slice(0, -1).join(", ") + " & " + names[names.length - 1]
      : names.slice(0, 2).join(", ") + ` +${names.length - 2}`;
  const roles = people.length === 1 && people[0].role ? people[0].role : "";
  return (
    <div className="ls-owners">
      <div className="ls-avatars">
        {people.map((p) =>
          p.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={p.id} className="ls-avatar" src={p.avatarUrl} alt="" title={p.name} />
          ) : (
            <span key={p.id} className="ls-avatar" title={p.name}>
              {p.name.slice(0, 1).toUpperCase()}
            </span>
          )
        )}
      </div>
      <div className="ls-owners-text">
        <small>{owners.title}</small>
        <b>{label}</b>
        {roles && <em>{roles}</em>}
      </div>
    </div>
  );
}

export function LoadingStage({
  config,
  progress,
  ready,
  phase,
  skippable,
  onSkip,
  onLeft,
  onMediaReady,
  contained = false,
  width,
  height,
  scale = 1,
  getFlyTarget,
  reducedMotion = false,
  preview = false,
}) {
  const { brand, theme, background, owners } = config;
  const rootRef = useRef(null);
  const veilRef = useRef(null);
  const logoRef = useRef(null);
  const ringRef = useRef(null);
  const edgeA = useRef(null);
  const edgeB = useRef(null);
  const flyerRef = useRef(null);
  const onLeftRef = useRef(onLeft);
  onLeftRef.current = onLeft;

  /* ---- rotating notes ---- */
  const count = config.messages.length;
  const [order, setOrder] = useState(null); // null = in the order staff wrote them
  const [pos, setPos] = useState(0);
  const [hold, setHold] = useState(false);
  const leaving = phase === "leaving";

  useEffect(() => {
    if (!config.shuffle || count < 2) {
      setOrder(null);
      return;
    }
    const idx = Array.from({ length: count }, (_, i) => i);
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    setOrder(idx);
    setPos(0);
  }, [config.shuffle, count]);

  useEffect(() => {
    if (count < 2 || hold || leaving) return undefined;
    const id = setTimeout(() => setPos((p) => (p + 1) % count), config.rotateSeconds * 1000);
    return () => clearTimeout(id);
  }, [pos, count, hold, leaving, config.rotateSeconds]);

  const activeIndex = count ? (order ? order[pos % count] : pos % count) : 0;

  /* ---- exit transition ---- */
  useEffect(() => {
    if (phase !== "leaving") return undefined;
    const cancel = runTransition({
      kind: reducedMotion ? "fade" : config.transition,
      root: rootRef.current,
      veil: veilRef.current,
      logo: logoRef.current,
      ring: ringRef.current,
      edges: [edgeA.current, edgeB.current],
      flyer: flyerRef.current,
      scale,
      getFlyTarget,
      onDone: () => onLeftRef.current && onLeftRef.current(),
    });
    return cancel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const vars = useMemo(
    () => ({
      "--ls-bg": theme.background,
      "--ls-surface": theme.surface,
      "--ls-accent": theme.accent,
      "--ls-ink": theme.accentInk,
      "--ls-text": theme.text,
      "--ls-muted": theme.muted,
      "--ls-accent-soft": rgba(theme.accent, 0.16),
      "--ls-accent-glow": rgba(theme.accent, 0.5),
      "--ls-card": rgba(theme.surface, 0.74),
      "--ls-line": rgba(theme.text, 0.13),
      "--ls-track": rgba(theme.text, 0.14),
      "--ls-vig": colorForPreviewLuminance(theme.background) > 0.6 ? "rgba(0,0,0,0.1)" : "rgba(0,0,0,0.5)",
      "--ls-overlay": background.overlay,
      "--ls-blur": background.blur + "px",
      "--ls-rotate": config.rotateSeconds + "s",
    }),
    [theme, background.overlay, background.blur, config.rotateSeconds]
  );

  const style = { ...vars };
  if (contained) {
    style.width = width;
    style.height = height;
    style.transform = `scale(${scale})`;
  }

  const lines = config.statusLines;
  const status = ready
    ? config.readyLine
    : lines.length
      ? lines[Math.min(lines.length - 1, Math.floor(progress * lines.length))]
      : "Loading…";
  const pct = Math.round(progress * 100);

  return (
    <div
      ref={rootRef}
      className={
        "ls-root " + (contained ? "is-contained" : "is-live") + (preview ? " is-preview" : "") + (config.winterTheme ? " is-winter" : "") + (leaving ? " is-leaving" : "") + (ready ? " is-ready" : "")
      }
      style={style}
      role={contained ? undefined : "dialog"}
      aria-modal={contained ? undefined : "true"}
      aria-label={contained ? undefined : `${brand.name} is loading`}
      aria-hidden={contained ? "true" : undefined}
      data-bg={background.type}
    >
      <div ref={veilRef} className="ls-veil">
        <Background bg={background} reduced={reducedMotion} onMediaReady={onMediaReady} winterTheme={config.winterTheme} />

        <div className="ls-content">
          <div className="ls-stack">
            <div ref={logoRef} className="ls-logo-slot">
              <Logo url={brand.logoUrl} animation={brand.logoAnimation} />
            </div>

            <div className="ls-brand ls-out">
              <div className="ls-brand-name">{brand.name}</div>
              {brand.tagline && <div className="ls-tagline">{brand.tagline}</div>}
            </div>

            {count > 0 && (
              <div
                className="ls-notes ls-out"
                onMouseEnter={() => setHold(true)}
                onMouseLeave={() => setHold(false)}
                onFocus={() => setHold(true)}
                onBlur={() => setHold(false)}
              >
                <div className="ls-card">
                  {config.messages.map((m, i) => {
                    const kind = MESSAGE_KINDS.find((k) => k.value === m.kind) || MESSAGE_KINDS[0];
                    const near = Math.abs(i - activeIndex) <= 1 || Math.abs(i - activeIndex) >= count - 1;
                    return (
                      <article
                        key={m.id + i}
                        className={"ls-slide" + (i === activeIndex ? " is-active" : "")}
                        data-kind={m.kind}
                        aria-hidden={i === activeIndex ? undefined : "true"}
                      >
                        <div className="ls-slide-main">
                          <span className="ls-chip">
                            <KindIcon name={kind.icon} />
                            {m.label || kind.label}
                          </span>
                          {m.title && <h3 className="ls-slide-title">{m.title}</h3>}
                          {m.text && <p className="ls-slide-text">{m.text}</p>}
                        </div>
                        {m.imageUrl && near && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img className="ls-slide-img" src={m.imageUrl} alt="" draggable={false} />
                        )}
                      </article>
                    );
                  })}
                </div>
                {count > 1 && (
                  <div className="ls-dots" role="tablist" aria-label="Notes">
                    {count <= 10 ? (
                      config.messages.map((m, i) => (
                        <button
                          key={m.id + i}
                          type="button"
                          role="tab"
                          aria-selected={i === activeIndex}
                          aria-label={`Show note ${i + 1}`}
                          className={"ls-dot" + (i === activeIndex ? " is-active" : "")}
                          onClick={() => setPos(order ? order.indexOf(i) : i)}
                        >
                          <span key={i === activeIndex ? "on" + pos : "off"} />
                        </button>
                      ))
                    ) : (
                      <span className="ls-count">
                        {pos + 1} / {count}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}

            {config.showProgress && (
              <div className="ls-progress ls-out" role="status" aria-live="polite">
                <div
                  className="ls-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                  aria-label="Loading progress"
                >
                  <div className="ls-bar-fill" style={{ width: pct + "%" }} />
                </div>
                <div className="ls-status">
                  <span key={status} className="ls-status-text">
                    {status}
                  </span>
                  <span className="ls-pct">{pct}%</span>
                </div>
              </div>
            )}
          </div>

          <div className="ls-footer ls-out">
            <Owners owners={owners} />
            {config.footerText && <div className="ls-footer-text">{config.footerText}</div>}
          </div>

          {config.allowSkip && (
            <button
              type="button"
              className={"ls-skip ls-out" + (skippable && !leaving ? " is-visible" : "")}
              onClick={onSkip}
              tabIndex={skippable && !leaving ? 0 : -1}
            >
              Skip
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Effects that sit above the masked veil. */}
      <div ref={ringRef} className="ls-ring" />
      <div ref={edgeA} className="ls-edge" />
      <div ref={edgeB} className="ls-edge" />
      <div ref={flyerRef} className="ls-flyer" aria-hidden="true">
        <Logo url={brand.logoUrl} animation="none" isStatic />
      </div>
    </div>
  );
}
