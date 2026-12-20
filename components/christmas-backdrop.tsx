import type { CSSProperties } from "react";

const snowflakes = Array.from({ length: 34 }, (_, index) => ({
  left: `${(index * 37 + 11) % 100}%`,
  duration: `${15 + (index * 7) % 18}s`,
  delay: `${-((index * 11) % 30)}s`,
  size: `${7 + (index * 3) % 8}px`,
  drift: `${((index * 17) % 90) - 45}px`,
}));

const trees = ["tree-top-left", "tree-top-right", "tree-bottom-left", "tree-bottom-right"];

export default function ChristmasBackdrop() {
  return (
    <div className="christmas-backdrop" aria-hidden="true">
      {trees.map((tree) => (
        <div className={`christmas-tree ${tree}`} key={tree}>
          <span className="tree-star" />
          <span className="tree-canopy" />
          <span className="tree-trunk" />
        </div>
      ))}
      <div className="snowfall">
        {snowflakes.map((flake, index) => (
          <span
            className="snowflake"
            key={index}
            style={{
              left: flake.left,
              animationDuration: flake.duration,
              animationDelay: flake.delay,
              fontSize: flake.size,
              "--snow-drift": flake.drift,
            } as CSSProperties}
          >
            ❄
          </span>
        ))}
      </div>
    </div>
  );
}