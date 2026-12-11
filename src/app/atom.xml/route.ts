import { resolveServerUrl } from "@/config/server-url";
import { getSiteSettings } from "@/lib/read";
import { buildAtomFeed } from "@/lib/seo/atom";
import { FEED_CACHE_CONTROL } from "@/lib/seo/feed-cache";
import { feedDescription } from "@/lib/seo/feed-description";
import { getFeedJobs } from "@/lib/seo/queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const [settings, jobs] = await Promise.all([
    getSiteSettings(),
    getFeedJobs(),
  ]);
  const body = buildAtomFeed({
    jobs,
    siteDescription: feedDescription(settings),
    siteName: settings.name,
    siteUrl: resolveServerUrl(),
  });

  return new Response(body, {
    headers: {
      "cache-control": FEED_CACHE_CONTROL,
      "content-type": "application/atom+xml; charset=utf-8",
    },
  });
}
