import { revalidateTag } from "next/cache";

export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || request.headers.get("x-revalidate-secret") !== secret) {
    return Response.json({ revalidated: false }, { status: 401 });
  }
  revalidateTag("jobs", { expire: 0 });
  revalidateTag("lookups", { expire: 0 });
  revalidateTag("settings", { expire: 0 });
  revalidateTag("pages", { expire: 0 });
  return Response.json({ revalidated: true });
}
