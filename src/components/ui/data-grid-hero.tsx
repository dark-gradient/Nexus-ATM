import { useEffect, useRef } from "react";

export default function DataGridHero({
  rows = 25,
  cols = 35,
  spacing = 4,
  duration = 5.0,
  color = "rgba(34, 211, 238, 0.4)", // cyan-400 with opacity
  animationType = "pulse",
  pulseEffect = true,
  mouseGlow = true,
  opacityMin = 0.05,
  opacityMax = 0.4,
  background = "rgb(15, 15, 20)", // Slightly darker than zinc-900
  children,
}: any) {
  const gridRef = useRef<HTMLDivElement>(null);

  // Build grid cells on cfg change
  useEffect(() => {
    const container = gridRef.current;
    if (!container) return;

    container.innerHTML = "";
    container.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    container.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    container.style.gap = `${spacing}px`;
    container.style.setProperty("--mouse-glow-opacity", mouseGlow ? "1" : "0");

    const total = rows * cols;
    const centerRow = Math.floor(rows / 2);
    const centerCol = Math.floor(cols / 2);

    for (let i = 0; i < total; i++) {
      const cell = document.createElement("div");
      cell.className = "grid-cell transition-colors duration-500 rounded-[1px]";
      cell.style.backgroundColor = color;
      cell.style.setProperty("--opacity-min", opacityMin.toString());
      cell.style.setProperty("--opacity-max", opacityMax.toString());

      if (pulseEffect) {
        let delay;
        const r = Math.floor(i / cols);
        const c = i % cols;

        if (animationType === "wave") {
          delay = (r + c) * 0.1;
        } else if (animationType === "random") {
          delay = Math.random() * duration;
        } else {
          const dr = Math.abs(r - centerRow);
          const dc = Math.abs(c - centerCol);
          delay = Math.sqrt(dr * dr + dc * dc) * 0.2;
        }

        cell.style.animation = `cell-pulse ${duration}s infinite alternate`;
        cell.style.animationDelay = `${delay.toFixed(3)}s`;
      }

      container.appendChild(cell);
    }
  }, [
    rows,
    cols,
    spacing,
    color,
    animationType,
    pulseEffect,
    duration,
    opacityMin,
    opacityMax,
    mouseGlow,
  ]);

  // Mouse-follow glow
  useEffect(() => {
    if (!mouseGlow || !gridRef.current) return;
    const handler = (e: MouseEvent) => {
      const rect = gridRef.current!.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      gridRef.current!.style.setProperty("--mouse-x", `${x}px`);
      gridRef.current!.style.setProperty("--mouse-y", `${y}px`);
    };
    window.addEventListener("mousemove", handler);
    return () => window.removeEventListener("mousemove", handler);
  }, [mouseGlow]);

  return (
    <div className="relative w-full min-h-screen overflow-hidden" style={{ background }}>
      <style>{`
        .grid-container {
          position: absolute;
          inset: 0;
          display: grid;
          padding: ${spacing}px;
          z-index: 0;
          pointer-events: none;
        }
        .grid-cell {
          width: 100%;
          height: 100%;
          opacity: var(--opacity-min);
        }
        @keyframes cell-pulse {
          from { opacity: var(--opacity-min); }
          to { opacity: var(--opacity-max); }
        }
        .grid-container::before {
          content: "";
          position: absolute;
          inset: 0;
          background: radial-gradient(circle 600px at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(34, 211, 238, 0.15), transparent 40%);
          opacity: var(--mouse-glow-opacity);
          pointer-events: none;
          z-index: 1;
        }
        .hero-content {
          position: relative;
          z-index: 10;
          width: 100%;
          height: 100%;
        }
      `}</style>
      <div
        ref={gridRef}
        className="grid-container"
        aria-hidden="true"
      />
      <div
        className="hero-content flex flex-col items-center justify-center w-full min-h-screen"
        role="region"
        aria-label="Hero Content"
      >
        {children}
      </div>
    </div>
  );
}
