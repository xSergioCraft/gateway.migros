const FLAKES = Array.from({ length: 54 }, (_, index) => ({
  left: `${(index * 53 + 7) % 100}%`,
  top: `${(index * 37 + 13) % 100}%`,
  size: `${3 + (index % 4)}px`,
  duration: `${7 + (index * 7) % 8}s`,
  delay: `-${(index * 11) % 15}s`,
  drift: `${(index * 17) % 81 - 40}px`,
  opacity: 0.55 + (index % 5) * 0.09,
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
            "--snow-top": flake.top,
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
