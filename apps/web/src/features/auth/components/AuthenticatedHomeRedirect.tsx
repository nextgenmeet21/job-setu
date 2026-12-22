"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  clearCandidatePortalActive,
  getAuthenticatedCandidate,
  isCandidateOnboardingCompleted,
  isCandidatePortalHintActive,
  isCandidateVerified,
  subscribeCandidatePortalState,
} from "@/features/auth/services/auth.service";

/** Redirects signed-in, onboarded candidates away from the landing page back into /dashboard. */
export function AuthenticatedHomeRedirect() {
  const router = useRouter();
  const hasPortalHint = useSyncExternalStore(
    subscribeCandidatePortalState,
    isCandidatePortalHintActive,
    () => false,
  );
  const [verifiedRedirect, setVerifiedRedirect] = useState(false);

  useEffect(() => {
    let active = true;

    getAuthenticatedCandidate()
      .then((me) => {
        if (!active) return;
        if (
          me?.user &&
          isCandidateVerified(me.user) &&
          isCandidateOnboardingCompleted(me.user)
        ) {
          setVerifiedRedirect(true);
          router.replace("/dashboard");
          return;
        }
        clearCandidatePortalActive();
        setVerifiedRedirect(false);
      })
      .catch(() => {
        if (!active) return;
        setVerifiedRedirect(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  if (!hasPortalHint && !verifiedRedirect) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#EFF7FF]/95 backdrop-blur-sm"
    >
      <Loader2 className="h-9 w-9 animate-spin text-[#0866F5]" />
      <p className="mt-3 text-sm font-bold text-[#102B55]">
        Returning to your Job Setu Dashboard...
      </p>
    </div>
  );
}
