"use client";

import { useEffect, useState } from "react";
import {
  getAuthenticatedCandidate,
  isCandidateVerified,
  type AuthUser,
} from "@/features/auth/services/auth.service";

/** Returns the verified candidate session (if signed in) and the right portal target href. */
export function useVerifiedCandidate(): {
  authUser: AuthUser | null;
  portalHref: "/dashboard" | "/onboarding" | "/login";
} {
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    let mounted = true;
    getAuthenticatedCandidate()
      .then((me) => {
        if (mounted && me?.user && isCandidateVerified(me.user)) {
          setAuthUser(me.user);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const portalHref = authUser
    ? authUser.onboarding_completed_at
      ? "/dashboard"
      : "/onboarding"
    : "/login";

  return { authUser, portalHref };
}
