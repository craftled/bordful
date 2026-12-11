import { resolveServerUrl } from "@/config/server-url";
import { getSiteSettings } from "@/lib/read";
import { FEED_CACHE_CONTROL } from "@/lib/seo/feed-cache";
import { feedDescription } from "@/lib/seo/feed-description";
import { getFeedJobs } from "@/lib/seo/queries";
import { buildRssFeed } from "@/lib/seo/rss";

export const dynamic = "force-dynamic";

export async function GET() {
  const [settings, jobs] = await Promise.all([
    getSiteSettings(),
    getFeedJobs(),
  ]);
  const siteUrl = resolveServerUrl();
  const body = buildRssFeed({
    jobs,
    siteDescription: feedDescription(settings),
    siteName: settings.name,
    siteUrl,
  });

  return new Response(body, {
    headers: {
      "cache-control": FEED_CACHE_CONTROL,
      "content-type": "application/rss+xml; charset=utf-8",
    },
  });
}
