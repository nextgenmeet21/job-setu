import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

interface JobSeoRecord {
  data?: {
    title?: string;
    organization?: string;
    organisation_name?: string;
    last_date?: string | null;
    total_vacancies?: number | null;
  };
}

export default async function JobOpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

  let title = slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  let organization = "Government IT Recruitment";
  let vacanciesLabel = "Official Notification";

  if (apiBase) {
    try {
      const res = await fetch(`${apiBase}/api/v1/jobs/${encodeURIComponent(slug)}`, {
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) {
        const body = (await res.json()) as JobSeoRecord;
        if (body.data?.title) title = body.data.title;
        if (body.data?.organisation_name || body.data?.organization) {
          organization =
            body.data.organisation_name || body.data.organization || organization;
        }
        if (body.data?.total_vacancies) {
          vacanciesLabel = `${body.data.total_vacancies} Vacancies`;
        }
      }
    } catch {
      // Fallback to slug-derived title cleanly when API is unreachable.
    }
  }

  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          background: "linear-gradient(135deg, #0B192C 0%, #0D1F3F 60%, #2563EB 100%)",
          color: "#FFFFFF",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "12px",
              fontSize: 28,
              fontWeight: 800,
              letterSpacing: "-0.02em",
            }}
          >
            <span>JOB SETU</span>
            <span style={{ color: "#56AEF5", fontSize: 20, fontWeight: 600 }}>
              • Official Government IT Jobs
            </span>
          </div>
          <div
            style={{
              background: "rgba(255,255,255,0.14)",
              borderRadius: 999,
              padding: "10px 20px",
              fontSize: 20,
              fontWeight: 700,
            }}
          >
            {vacanciesLabel}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: "#93C5FD",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {organization}
          </div>
          <div
            style={{
              fontSize: 52,
              fontWeight: 800,
              lineHeight: 1.15,
              maxWidth: "1020px",
            }}
          >
            {title.length > 96 ? `${title.slice(0, 93)}...` : title}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.18)",
            paddingTop: "24px",
            fontSize: 20,
            color: "#CBD5E1",
          }}
        >
          <span>Verified Official Sources (.gov.in / .nic.in / PSU)</span>
          <span style={{ color: "#FFFFFF", fontWeight: 700 }}>jobsetu.in</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
