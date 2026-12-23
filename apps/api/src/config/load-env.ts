import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

let loaded = false;

/**
 * Loads environment variables from app-local `.env` (apps/api/.env) first if
 * present, then falls back to the monorepo root `.env`. Existing process.env
 * values (such as Vercel / CI environment variables) are never overwritten.
 */
export function loadApiEnvFiles(): void {
  if (loaded) return;
  loaded = true;

  const configDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(configDir, "../../.env"),
    path.resolve(configDir, "../../../../.env"),
  ];

  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath, override: false });
    }
  }
}

loadApiEnvFiles();
