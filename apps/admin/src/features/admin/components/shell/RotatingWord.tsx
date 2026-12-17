"use client";

import { useEffect, useState } from "react";

interface RotatingWordProps {
  words: string[];
  intervalMs?: number;
  className?: string;
}

/**
 * Cycles through `words` with a short exit/enter animation.
 * Renders the first word on the server so hydration matches.
 */
export function RotatingWord({ words, intervalMs = 2600, className = "" }: RotatingWordProps) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"in" | "out">("in");

  useEffect(() => {
    if (words.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let swap: ReturnType<typeof setTimeout>;
    const timer = setInterval(() => {
      setPhase("out");
      swap = setTimeout(() => {
        setIndex((i) => (i + 1) % words.length);
        setPhase("in");
      }, 260);
    }, intervalMs);

    return () => {
      clearInterval(timer);
      clearTimeout(swap);
    };
  }, [words.length, intervalMs]);

  return (
    <span
      className={`rotating-word inline-block text-[#0866F5] ${
        phase === "out" ? "rotating-word-out" : "rotating-word-in"
      } ${className}`}
      aria-live="off"
    >
      {words[index]}
    </span>
  );
}
