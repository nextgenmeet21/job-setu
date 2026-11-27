/**
 * Platform Statistics Data Service
 *
 * Provides a clean interface and data fetching logic for platform statistics.
 * In accordance with GovTech platform integrity principles:
 * - Never returns fake, simulated, or hardcoded numbers.
 * - When no active public statistics endpoint is available on the backend,
 *   returns neutral null values, which UI components render as placeholders ("—").
 * - Supports server-side data fetching with Next.js caching and revalidation.
 */

export interface PlatformStatistics {
  /** Total currently published and active jobs */
  activeJobs: number | null;
  /** Total registered government organizations */
  organizations: number | null;
  /** Total registered candidate accounts (excluding deleted & blocked) */
  activeUsers: number | null;
  /** Sum of vacancies across currently active published jobs */
  totalVacancies: number | null;
}

export const INITIAL_EMPTY_STATISTICS: PlatformStatistics = {
  activeJobs: null,
  organizations: null,
  activeUsers: null,
  totalVacancies: null,
};

/**
 * Fetches platform statistics from the public backend endpoint if available.
 * Gracefully returns null metrics when the endpoint is unconfigured or unavailable.
 */
export async function getPlatformStatistics(): Promise<PlatformStatistics> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL || process.env.API_URL;

  if (!apiUrl) {
    return INITIAL_EMPTY_STATISTICS;
  }

  try {
    const res = await fetch(`${apiUrl}/api/v1/statistics`, {
      next: { revalidate: 300 },
      headers: {
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return INITIAL_EMPTY_STATISTICS;
    }

    const payload = (await res.json()) as {
      data?: {
        activeJobs?: unknown;
        organizations?: unknown;
        activeUsers?: unknown;
        totalVacancies?: unknown;
      };
    };

    const data = payload?.data;

    return {
      activeJobs: typeof data?.activeJobs === "number" ? data.activeJobs : null,
      organizations: typeof data?.organizations === "number" ? data.organizations : null,
      activeUsers: typeof data?.activeUsers === "number" ? data.activeUsers : null,
      totalVacancies: typeof data?.totalVacancies === "number" ? data.totalVacancies : null,
    };
  } catch {
    return INITIAL_EMPTY_STATISTICS;
  }
}
