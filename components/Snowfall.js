const FLAKES = Array.from({ length: 40 }, (_, index) => ({
  left: `${(index * 53 + 7) % 100}%`,
  size: `${2 + (index % 3)}px`,
  duration: `${9 + (index * 7) % 12}s`,
  delay: `-${(index * 11) % 20}s`,
  drift: `${(index * 17) % 61 - 30}px`,
  opacity: 0.35 + (index % 5) * 0.12,
}));

export function Snowfall({ className }) {
  return (
    <div className={className} aria-hidden="true">
      {FLAKES.map((flake, index) => (
        <span
          key={index}
          className="snowflake"
          style={{
            "--snow-left": flake.left,
            "--snow-size": flake.size,
            "--snow-duration": flake.duration,
            "--snow-delay": flake.delay,
            "--snow-drift": flake.drift,
            "--snow-opacity": flake.opacity,
          }}
        />
      ))}
    </div>
  );
}
