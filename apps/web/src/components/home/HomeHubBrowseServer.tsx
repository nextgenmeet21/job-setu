import { cacheLife, cacheTag } from "next/cache";

import {
  HomeHubBrowseSection,
  type HubPillItem,
} from "@/components/home/HomeHubBrowseSection";

const API = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/[/]+$/, "");

const FALLBACK_QUALIFICATIONS: HubPillItem[] = [
  { name: "B.E./B.Tech", slug: "be-btech" },
  { name: "BCA", slug: "bca" },
  { name: "MCA", slug: "mca" },
  { name: "M.Sc IT", slug: "msc-it" },
];

const FALLBACK_ROLES: HubPillItem[] = [
  { name: "Software Developer", slug: "software-developer" },
  { name: "Network Admin", slug: "network-admin" },
];

const FALLBACK_STATES: HubPillItem[] = [
  { name: "Gujarat", slug: "gujarat" },
  { name: "Maharashtra", slug: "maharashtra" },
  { name: "Karnataka", slug: "karnataka" },
  { name: "Delhi", slug: "delhi-nct" },
  { name: "Rajasthan", slug: "rajasthan" },
  { name: "Tamil Nadu", slug: "tamil-nadu" },
  { name: "Uttar Pradesh", slug: "uttar-pradesh" },
  { name: "Telangana", slug: "telangana" },
];

const FALLBACK_ORG_TYPES: HubPillItem[] = [
  { name: "Central Government", slug: "central" },
  { name: "State Government", slug: "state" },
  { name: "PSU", slug: "psu" },
  { name: "Public Sector Bank", slug: "bank" },
];

async function getHubDirectoryData() {
  "use cache";
  cacheLife({ stale: 600, revalidate: 1800, expire: 3600 });
  cacheTag("lookups");

  if (!API || !/^https?:\/\//i.test(API)) {
    return {
      qualifications: FALLBACK_QUALIFICATIONS,
      roles: FALLBACK_ROLES,
      states: FALLBACK_STATES,
      organisationTypes: FALLBACK_ORG_TYPES,
    };
  }

  try {
    const res = await fetch(`${API}/api/v1/lookups`, {
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) throw new Error("Lookup fetch failed");
    const body = (await res.json()) as {
      data?: {
        degrees?: HubPillItem[];
        job_roles?: HubPillItem[];
        states?: HubPillItem[];
        organisation_types?: HubPillItem[];
      };
    };
    const d = body.data;
    return {
      qualifications:
        d?.degrees && d.degrees.length > 0 ? d.degrees.slice(0, 10) : FALLBACK_QUALIFICATIONS,
      roles:
        d?.job_roles && d.job_roles.length > 0 ? d.job_roles.slice(0, 10) : FALLBACK_ROLES,
      states:
        d?.states && d.states.length > 0 ? d.states.slice(0, 12) : FALLBACK_STATES,
      organisationTypes:
        d?.organisation_types && d.organisation_types.length > 0
          ? d.organisation_types.slice(0, 8)
          : FALLBACK_ORG_TYPES,
    };
  } catch {
    return {
      qualifications: FALLBACK_QUALIFICATIONS,
      roles: FALLBACK_ROLES,
      states: FALLBACK_STATES,
      organisationTypes: FALLBACK_ORG_TYPES,
    };
  }
}

export async function HomeHubBrowseServer() {
  const data = await getHubDirectoryData();
  return <HomeHubBrowseSection {...data} />;
}
