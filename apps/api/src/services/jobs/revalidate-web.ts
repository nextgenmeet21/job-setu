import { logger } from "../../utils/logger.js";

/** Tells apps/web that job data changed. Does nothing until REVALIDATE_SECRET is set. */
export async function revalidateWebCache(): Promise<void> {
  const secret = process.env.REVALIDATE_SECRET;
  const origin = process.env.WEB_ORIGIN?.split(",")[0]?.trim().replace(/\/$/, "");
  if (!secret || !origin) return;
  try {
    const res = await fetch(`${origin}/api/revalidate`, {
      method: "POST",
      headers: { "x-revalidate-secret": secret },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) logger.warn({ status: res.status }, "Web cache revalidation failed");
  } catch (error) {
    logger.warn({ error }, "Web cache revalidation failed");
  }
}
