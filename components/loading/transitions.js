// The "loading finished -> site" animations. Each one is driven frame by frame
// (requestAnimationFrame) because the iris / doors reveal needs a CSS mask that
// changes size every frame, which plain CSS transitions can't do.
//
// All coordinates are in the stage's own pixels. In the staff preview the stage
// is scaled down with a CSS transform, so measurements are divided by `scale`.

const inOutQuart = (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (t) => Math.min(1, Math.max(0, t));

function animate(duration, step) {
  let raf = 0;
  let cancelled = false;
  let start = null;
  const promise = new Promise((resolve) => {
    const frame = (now) => {
      if (cancelled) return;
      if (start === null) start = now;
      const t = clamp01((now - start) / duration);
      step(t);
      if (t < 1) raf = requestAnimationFrame(frame);
      else resolve();
    };
    raf = requestAnimationFrame(frame);
  });
  return {
    promise,
    cancel() {
      cancelled = true;
      cancelAnimationFrame(raf);
    },
  };
}

function setMask(el, value) {
  el.style.webkitMaskImage = value;
  el.style.maskImage = value;
}

function center(rect, rootRect, scale) {
  return {
    x: (rect.left + rect.width / 2 - rootRect.left) / scale,
    y: (rect.top + rect.height / 2 - rootRect.top) / scale,
  };
}

export function runTransition({ kind, root, veil, logo, ring, edges, flyer, scale = 1, getFlyTarget, onDone }) {
  const timers = [];
  const anims = [];
  let finished = false;

  const finish = () => {
    if (finished) return;
    finished = true;
    onDone && onDone();
  };
  // If the tab is hidden, requestAnimationFrame stops; never leave the loader stuck.
  timers.push(setTimeout(finish, 3500));

  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const run = (d, step) => {
    const a = animate(d, step);
    anims.push(a);
    return a.promise;
  };

  const rootRect = root.getBoundingClientRect();
  const W = rootRect.width / scale;
  const H = rootRect.height / scale;
  const logoRect = logo.getBoundingClientRect();
  const c = center(logoRect, rootRect, scale);

  const hide = () => {
    veil.style.visibility = "hidden";
    finish();
  };

  function fade(duration = 500) {
    run(duration, (t) => {
      veil.style.opacity = String(1 - smooth(t));
    }).then(hide);
  }

  function iris() {
    const R = Math.hypot(Math.max(c.x, W - c.x), Math.max(c.y, H - c.y)) + 70;
    const feather = 28;
    later(380, () => {
      run(950, (t) => {
        const r = inOutQuart(t) * R;
        setMask(veil, `radial-gradient(circle at ${c.x}px ${c.y}px, transparent ${r}px, #000 ${r + feather}px)`);
        if (ring) {
          const d = (r + feather / 2) * 2;
          ring.style.left = c.x + "px";
          ring.style.top = c.y + "px";
          ring.style.width = d + "px";
          ring.style.height = d + "px";
          ring.style.opacity = r < 6 ? "0" : String(Math.pow(1 - t, 0.8));
        }
      }).then(hide);
    });
  }

  function doors() {
    later(380, () => {
      run(900, (t) => {
        const w = inOutQuart(t) * (W / 2 + 40);
        const a = W / 2 - w;
        const b = W / 2 + w;
        setMask(
          veil,
          `linear-gradient(90deg, #000 0, #000 ${a}px, transparent ${a}px, transparent ${b}px, #000 ${b}px, #000 100%)`
        );
        const o = String(w < 3 ? 0 : Math.pow(1 - t, 1.4));
        if (edges) {
          edges[0].style.left = a + "px";
          edges[1].style.left = b + "px";
          edges[0].style.opacity = o;
          edges[1].style.opacity = o;
        }
      }).then(hide);
    });
  }

  function fly() {
    const target = getFlyTarget && getFlyTarget();
    if (!target || !(target.width > 2) || !flyer) return iris();

    const from = {
      x: (logoRect.left - rootRect.left) / scale,
      y: (logoRect.top - rootRect.top) / scale,
      w: logoRect.width / scale,
    };
    const to = {
      x: (target.left - rootRect.left) / scale,
      y: (target.top - rootRect.top) / scale,
      s: target.width / scale / from.w,
    };

    flyer.style.display = "block";
    flyer.style.width = from.w + "px";
    flyer.style.height = logoRect.height / scale + "px";
    flyer.style.transform = `translate(${from.x}px, ${from.y}px) scale(1)`;
    logo.style.visibility = "hidden";

    later(300, () => {
      run(950, (t) => {
        const e = inOutQuart(t);
        const arc = Math.sin(Math.PI * e) * -46;
        const x = from.x + (to.x - from.x) * e;
        const y = from.y + (to.y - from.y) * e + arc;
        const s = 1 + (to.s - 1) * e;
        flyer.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
        veil.style.opacity = String(1 - smooth(clamp01((t - 0.2) / 0.6)));
      }).then(() => {
        run(220, (t) => {
          flyer.style.opacity = String(1 - t);
        }).then(hide);
      });
    });
  }

  if (kind === "fade") fade(420);
  else if (kind === "doors") doors();
  else if (kind === "fly") fly();
  else iris();

  return function cancel() {
    timers.forEach(clearTimeout);
    anims.forEach((a) => a.cancel());
  };
}

export const _ease = { inOutQuart, outCubic };
