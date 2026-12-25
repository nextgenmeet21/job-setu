import type { JobListing } from "@/data/home-data";
import type { MasterLookups } from "@/features/profile/services/profile.service";
import type { HubKind } from "@/features/jobs/components/HubJobsView";

export interface HubInitialData {
  title: string | null;
  jobs: JobListing[];
  relatedHubs: Array<{ name: string; slug: string }>;
}

/** Picks the hub's display name and sibling links from the master lookups. */
export function pickHubOptions(kind: HubKind, slug: string, lookups: MasterLookups | null) {
  const options: Array<{ name: string; slug: string }> = !lookups
    ? []
    : kind === "state"
      ? lookups.states
      : kind === "qualification"
        ? lookups.degrees
        : kind === "role"
          ? lookups.job_roles
          : lookups.organisation_types;
  const wanted = slug.toLowerCase().trim();
  const matched = options.find(
    (o) => o.slug.toLowerCase() === wanted || o.name.toLowerCase() === wanted,
  );
  return {
    title: matched?.name ?? null,
    relatedHubs: options
      .filter((o) => o.slug.toLowerCase() !== wanted)
      .slice(0, 10)
      .map((o) => ({ name: o.name, slug: o.slug })),
  };
}
