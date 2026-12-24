import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

function loadRootPublicEnv(): Record<string, string> {
  const rootEnvPath = path.resolve(process.cwd(), "../../.env");
  const exposed: Record<string, string> = {};

  if (fs.existsSync(rootEnvPath)) {
    const raw = fs.readFileSync(rootEnvPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let value = trimmed.slice(eqIdx + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = value;
      }
    }
  }

  for (const key of [
    "NEXT_PUBLIC_API_URL",
    "NEXT_PUBLIC_WEB_URL",
    "NEXT_PUBLIC_SITE_URL",
    "NEXT_PUBLIC_GOOGLE_CLIENT_ID",
    "NEXT_PUBLIC_APPLE_CLIENT_ID",
  ]) {
    if (process.env[key]) {
      exposed[key] = process.env[key];
    }
  }

  return exposed;
}

const nextConfig: NextConfig = {
  /* config options here */
  env: loadRootPublicEnv(),
  // Keep dev overlay badge from blocking mobile bottom navigation.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  // Proxy API calls through the web domain so the session cookie stays first-party.
  async rewrites() {
    const api = (process.env.NEXT_PUBLIC_API_URL ?? "").trim().replace(/\/+$/, "");
    if (!api) return [];
    return [{ source: "/api/v1/:path*", destination: `${api}/api/v1/:path*` }];
  },
};

export default nextConfig;
