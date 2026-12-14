import type { MetadataRoute } from "next";
import { TAXONOMY_INDEX_PATH } from "@/components/board/taxonomy-tabs";
import { isMarketingEnabled } from "@/config/flags";
import { resolveServerUrl } from "@/config/server-url";
import type { TaxonomyKind } from "@/lib/board/paths";
import { buildTaxonomyArchivePath } from "@/lib/board/paths";
import { MIN_INDEXED_ARCHIVE_JOBS } from "@/lib/board/taxonomy";
import { getSiteSettings } from "@/lib/read";
import { hasIndexableArchive } from "@/lib/read/board-search";
import { boardSummary } from "@/lib/read/board-summary";
import { getSitemapJobs } from "@/lib/seo/queries";
import { buildSitemapEntries } from "@/lib/seo/sitemap";

const TAXONOMY_INDEX_PATHS = Object.values(TAXONOMY_INDEX_PATH);

async function archiveEntries(siteUrl: string) {
  const { taxonomy, indexable, total } = await boardSummary();
  const groups: [TaxonomyKind, typeof taxonomy.types][] = [
    ["type", taxonomy.types],
    ["level", taxonomy.levels],
    ["location", taxonomy.locations],
    ["language", taxonomy.languages],
  ];
  const entries: { url: string }[] = [];
  for (const [kind, facets] of groups) {
    for (const { slug, count } of facets) {
      if (count < MIN_INDEXED_ARCHIVE_JOBS) {
        continue;
      }
      if (
        total === indexable ||
        // biome-ignore lint/performance/noAwaitInLoops: Limit concurrent DB reads when samples are installed.
        (await hasIndexableArchive(
          { kind, value: slug },
          MIN_INDEXED_ARCHIVE_JOBS
        ))
      ) {
        entries.push({ url: siteUrl + buildTaxonomyArchivePath(kind, slug) });
      }
    }
  }
  return entries;
}

export default async function sitemap(
  includeJobs: boolean
): Promise<MetadataRoute.Sitemap> {
  const siteUrl = resolveServerUrl();
  const [jobs, settings] = await Promise.all([
    includeJobs ? getSitemapJobs() : [],
    getSiteSettings(),
  ]);
  const entries = buildSitemapEntries({
    alerts: settings.alerts.enabled,
    jobs,
    marketing: isMarketingEnabled(),
    postJob: settings.postJob.enabled,
    siteUrl,
  });
  if (!includeJobs) {
    entries.push(...(await archiveEntries(siteUrl)));
  }
  const known = new Set(entries.map((entry) => entry.url));
  const indexes = TAXONOMY_INDEX_PATHS.map((path) => `${siteUrl}${path}`)
    .filter((url) => !known.has(url))
    .map((url) => ({ url }));
  // The taxonomy indexes sit with the other section pages, ahead of the jobs.
  const sections = entries.findIndex((entry) => entry.url.includes("/jobs/"));
  const at = sections === -1 ? entries.length : sections;

  return [...entries.slice(0, at), ...indexes, ...entries.slice(at)];
}
