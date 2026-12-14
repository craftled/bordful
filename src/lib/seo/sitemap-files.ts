import { sql } from "@payloadcms/db-postgres";
import { resolveServerUrl } from "@/config/server-url";
import { discoveryPath } from "@/lib/board/discovery";
import { rows, visible } from "@/lib/read/board-db";
import { getBrowseGroups } from "@/lib/read/browse";
import sections from "./section-sitemap";

const size = 50_000;
function xml(
  entries: { url: string; lastModified?: Date | string }[],
  index = false
) {
  const root = index ? "sitemapindex" : "urlset";
  const tag = index ? "sitemap" : "url";
  const body = entries
    .map(({ url, lastModified }) => {
      const loc = url
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
      const date = lastModified
        ? `<lastmod>${new Date(lastModified).toISOString()}</lastmod>`
        : "";
      return `<${tag}><loc>${loc}</loc>${date}</${tag}>`;
    })
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<${root} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</${root}>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } }
  );
}
export async function sitemapIndex() {
  const [bounds = { jobs: 0, companies: 0 }] = await rows<{
    jobs: number;
    companies: number;
  }>(
    sql`select coalesce(max(id),0) jobs,(select coalesce(max(id),0) from companies) companies from jobs`
  );
  if (bounds.jobs <= 5000) {
    return xml(await sections(true));
  }
  const base = resolveServerUrl();
  const files = [{ url: `${base}/sitemap/sections.xml` }];
  for (const kind of ["jobs", "companies"] as const) {
    for (let i = 0; i < Math.ceil(bounds[kind] / size); i += 1) {
      files.push({ url: `${base}/sitemap/${kind}-${i}.xml` });
    }
  }
  const groups = await browseUrls();
  for (let i = 0; i < Math.ceil(groups.length / size); i += 1) {
    files.push({ url: `${base}/sitemap/browse-${i}.xml` });
  }
  return xml(files, true);
}
async function browseUrls() {
  const groups = (await getBrowseGroups()).filter((group) => group.indexable);
  return groups.length ? ["/browse", ...groups.map(discoveryPath)] : [];
}
const FILE_PATTERN =
  /^(?<kind>jobs|companies|browse)-(?<page>0|[1-9]\d{0,4})\.xml$/u;
export async function sitemapFile(file: string) {
  if (file === "sections.xml") {
    return xml(await sections(false));
  }
  const match = FILE_PATTERN.exec(file);
  if (!match) {
    return new Response(null, { status: 404 });
  }
  const [, kind, page] = match;
  const start = Number(page) * size;
  const end = start + size;
  if (kind === "browse") {
    const base = resolveServerUrl();
    return xml(
      (await browseUrls())
        .slice(start, end)
        .map((path) => ({ url: base + path }))
    );
  }
  const records = await rows<{ slug: string; published?: string }>(
    kind === "jobs"
      ? sql`select j.slug,j.published_at published from jobs j where j.id>${start} and j.id<=${end} and ${visible} and j.slug is not null and j.origin<>'bordfeed_sample' order by j.id`
      : sql`select c.slug from companies c where c.id>${start} and c.id<=${end} and exists(select 1 from jobs j where j.company_slug=c.slug and ${visible} and j.origin<>'bordfeed_sample') order by c.id`
  );
  const base = resolveServerUrl();
  return xml(
    records.map((row) => ({
      url: `${base}/${kind}/${row.slug}`,
      lastModified: row.published,
    }))
  );
}
