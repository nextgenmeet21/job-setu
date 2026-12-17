"use client";

import { useEffect, useRef } from "react";

/**
 * Flowing pastel gradient behind the whole admin console.
 * Pure CSS blobs drift slowly; on top, a soft glow follows the cursor and
 * its colour shifts (hue) with the pointer position.
 * Motion is skipped for reduced-motion users and touch devices.
 */
export function AmbientBackground() {
  const glowRef = useRef<HTMLSpanElement>(null);
  const tintRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const glow = glowRef.current;
    const tint = tintRef.current;
    if (!glow || !tint) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;

    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 3;
    let x = targetX;
    let y = targetY;
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!raf) raf = requestAnimationFrame(frame);
    };

    const frame = () => {
      // Ease towards the pointer so the colour trails smoothly.
      x += (targetX - x) * 0.08;
      y += (targetY - y) * 0.08;

      const w = window.innerWidth;
      const h = window.innerHeight;
      // Hue travels across the pastel range as the cursor moves.
      const hue = Math.round(190 + (x / w) * 170 + (y / h) * 60) % 360;

      glow.style.transform = `translate3d(${x - 260}px, ${y - 260}px, 0)`;
      glow.style.background = `radial-gradient(circle, hsla(${hue}, 95%, 72%, 0.75) 0%, hsla(${(hue + 50) % 360}, 95%, 78%, 0.35) 45%, transparent 70%)`;
      tint.style.background = `linear-gradient(115deg, hsla(${hue}, 90%, 85%, 0.28), hsla(${(hue + 80) % 360}, 90%, 88%, 0.2))`;

      const settled = Math.abs(targetX - x) < 0.5 && Math.abs(targetY - y) < 0.5;
      raf = settled ? 0 : requestAnimationFrame(frame);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F4F8FF]"
    >
      <span className="ambient-blob ambient-blob-a" />
      <span className="ambient-blob ambient-blob-b" />
      <span className="ambient-blob ambient-blob-c" />
      <span className="ambient-blob ambient-blob-d" />
      <span ref={tintRef} className="absolute inset-0 transition-none" />
      <span
        ref={glowRef}
        className="absolute top-0 left-0 h-[520px] w-[520px] rounded-full blur-3xl will-change-transform"
        style={{ transform: "translate3d(-999px,-999px,0)" }}
      />
      <span className="grid-bg absolute inset-0 opacity-70" />
    </div>
  );
}
