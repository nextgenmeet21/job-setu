"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

const THRESHOLD = 80;
const MAX_PULL = 120;

function startsInScrolledArea(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  if (el?.closest('input, textarea, select, [role="dialog"]')) return true;
  while (el && el !== document.body) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}

/** Touch pull-down-to-reload for small screens. */
export function PullToRefresh({ enabled }: { enabled: boolean }) {
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    let startX = 0;
    let startY = 0;
    let tracking = false;
    let distance = 0;

    const reset = () => {
      tracking = false;
      distance = 0;
      setPull(0);
    };
    const onStart = (e: TouchEvent) => {
      reset();
      if (e.touches.length !== 1 || window.scrollY > 0) return;
      if (window.innerWidth >= 1024 || startsInScrolledArea(e.target)) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      tracking = true;
    };
    const onMove = (e: TouchEvent) => {
      if (!tracking) return;
      if (e.touches.length !== 1 || window.scrollY > 0) return reset();
      const dx = Math.abs(e.touches[0].clientX - startX);
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || dx > dy) {
        distance = 0;
        setPull(0);
        return;
      }
      distance = Math.min(MAX_PULL, dy * 0.5);
      setPull(distance);
    };
    const onEnd = () => {
      const shouldReload = tracking && distance >= THRESHOLD;
      reset();
      if (shouldReload) {
        setRefreshing(true);
        window.location.reload();
      }
    };

    const root = document.documentElement;
    const previous = root.style.overscrollBehaviorY;
    // Stop the browser's own pull-to-refresh from firing on top of this one.
    root.style.overscrollBehaviorY = "contain";

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", reset);
    return () => {
      root.style.overscrollBehaviorY = previous;
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", reset);
      setPull(0);
    };
  }, [enabled]);

  if (!refreshing && pull === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-16 z-20 flex justify-center lg:hidden"
      style={{ transform: `translateY(${refreshing ? THRESHOLD / 2 : pull / 2}px)` }}
    >
      <span
        className={`flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md transition-colors ${
          refreshing || pull >= THRESHOLD ? "text-[#2563EB]" : "text-slate-400"
        }`}
      >
        <RefreshCw
          className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`}
          style={refreshing ? undefined : { transform: `rotate(${pull * 3}deg)` }}
        />
      </span>
    </div>
  );
}
