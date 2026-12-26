"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Slim top progress bar giving instant visual feedback during client-side
 * Next.js route transitions. Respects prefers-reduced-motion automatically.
 */
export function NavigationProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navigating, setNavigating] = useState(false);

  // Clear progress indicator once route actually commits
  useEffect(() => {
    const id = window.requestAnimationFrame(() => setNavigating(false));
    return () => window.cancelAnimationFrame(id);
  }, [pathname, searchParams]);

  // Start bar immediately when an internal link is clicked
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const href = anchor.getAttribute("href") ?? "";
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        return;
      }
      try {
        const nextUrl = new URL(anchor.href, window.location.href);
        if (nextUrl.origin !== window.location.origin) return;
        const currentPath = window.location.pathname + window.location.search;
        const nextPath = nextUrl.pathname + nextUrl.search;
        if (nextPath !== currentPath) {
          setNavigating(true);
        }
      } catch {
        // ignore invalid URLs
      }
    };

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  if (!navigating) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-transparent"
    >
      <div className="h-full w-3/5 animate-[pulse_1s_ease-in-out_infinite] rounded-r-full bg-gradient-to-r from-[#2563EB] via-sky-400 to-[#10B981] transition-all duration-300" />
    </div>
  );
}
