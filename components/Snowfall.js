"use client";

import { useEffect, useRef } from "react";

const rand = (min, max) => min + Math.random() * (max - min);

// depth 0 = far (small, slow, faint), 1 = near (big, fast, bright)
function spawn(width, height, anywhere) {
  const depth = Math.random() ** 1.8;
  return {
    x: rand(0, width),
    y: anywhere ? rand(0, height) : rand(-40, -8),
    depth,
    r: 1 + depth * 2.6 + rand(-0.3, 0.3),
    fall: 22 + depth * 55 + rand(-8, 8), // px per second
    sway: rand(6, 26),
    swaySpeed: rand(0.4, 1.3),
    phase: rand(0, Math.PI * 2),
    alpha: 0.4 + depth * 0.55,
  };
}

// One soft flake, drawn once and reused
function makeSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  const fill = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  fill.addColorStop(0, "rgba(255,255,255,1)");
  fill.addColorStop(0.45, "rgba(240,248,255,0.9)");
  fill.addColorStop(1, "rgba(200,228,255,0)");
  g.fillStyle = fill;
  g.fillRect(0, 0, 32, 32);
  return c;
}

export function Snowfall({ className }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas.getContext("2d");
    const sprite = makeSprite();
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let flakes = [];
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = null;
    let time = 0;

    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = w && h ? Math.round(Math.min(220, Math.max(60, (w * h) / 8000))) : 0;
      // keep existing flakes in place, scaled to the new size
      if (width && height) {
        for (const f of flakes) {
          f.x *= w / width;
          f.y *= h / height;
        }
      }
      width = w;
      height = h;
      while (flakes.length < count) flakes.push(spawn(w, h, true));
      flakes.length = count;
    };

    const draw = (now) => {
      const dt = last === null ? 0 : Math.min((now - last) / 1000, 0.05);
      last = now;
      time += dt;
      const calm = query.matches || document.documentElement.dataset.motion === "reduced";
      const pace = calm ? 0.45 : 1;
      // slow, uneven gusts so the wind never looks like a fixed loop
      const wind = calm ? 4 : Math.sin(time * 0.13) * 14 + Math.sin(time * 0.37 + 2) * 8;

      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < flakes.length; i++) {
        let f = flakes[i];
        f.y += f.fall * pace * dt;
        f.x += (wind * (0.4 + f.depth) + Math.sin(time * f.swaySpeed + f.phase) * f.sway) * pace * dt;
        if (f.y > height + 8) f = flakes[i] = spawn(width, height, false);
        if (f.x < -8) f.x += width + 16;
        else if (f.x > width + 8) f.x -= width + 16;
        const size = f.r * 3;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprite, f.x - size / 2, f.y - size / 2, size, size);
      }
      frame = requestAnimationFrame(draw);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    frame = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <div className={className} aria-hidden="true">
      <canvas ref={ref} style={{ display: "block", width: "100%", height: "100%" }} />
    </div>
  );
}
