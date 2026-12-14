import config from "@payload-config";
import { getPayload } from "payload";
import { toJobListItem } from "@/lib/read/mappers";
import {
  JOB_LIST_POPULATE as POPULATE,
  JOB_LIST_SELECT as SELECT,
} from "@/lib/read/queries";
import type { JobListItem } from "@/lib/read/types";
import { MAX_SAVED_JOB_SLUGS, parseSavedJobSlugs } from "./slugs";

export const runtime = "nodejs";
// dynamic: response depends on the requested slugs, never static HTML.
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  const slugs = parseSavedJobSlugs(
    new URL(request.url).searchParams.get("slugs")
  );
  if (slugs === null) {
    return Response.json(
      { error: `too many slugs (max ${MAX_SAVED_JOB_SLUGS})` },
      { status: 400 }
    );
  }
  if (slugs.length === 0) {
    return Response.json({ jobs: [] });
  }

  try {
    const payload = await getPayload({ config });
    const result = await payload.find({
      collection: "jobs",
      depth: 1,
      draft: false,
      limit: slugs.length,
      overrideAccess: false,
      pagination: false,
      populate: POPULATE,
      select: SELECT,
      where: { slug: { in: slugs } },
    });
    const jobs: JobListItem[] = result.docs.map((doc) => toJobListItem(doc));
    return Response.json(
      { jobs },
      { headers: { "cache-control": "private, max-age=60" } }
    );
  } catch {
    return Response.json({ error: "lookup failed" }, { status: 500 });
  }
}
