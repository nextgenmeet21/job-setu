import type { MetadataRoute } from "next";

function getSiteOrigin(): string {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ||
    "https://jobsetu.in"
  );
}

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/login",
          "/onboarding",
          "/dashboard",
          "/profile",
          "/saved",
          "/settings",
        ],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
  };
}
