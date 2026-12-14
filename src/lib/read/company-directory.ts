import { sql } from "@payloadcms/db-postgres";
import { hydrate, rows, visible } from "./board-db";
import { cachedRead } from "./cache";
import type { CompanyStats } from "./company-stats";
import { HIRING_WINDOW_MS } from "./company-stats";
import { READ_TAGS } from "./tags";

const directorySql = (now: Date) => sql`
  SELECT j."company_slug" AS slug,
    max(j."company_name") AS name,
    coalesce(max(jm."variants_card_url"), max(jm."url"), max(cm."variants_card_url"), max(cm."url"), max(c."logo_url")) AS "logoUrl",
    count(*)::int AS count,
    bool_or(j."published_at" >= ${new Date(now.getTime() - HIRING_WINDOW_MS).toISOString()}) AS "hiringThisWeek",
    (count(*) filter (where j."workplace_type" = 'remote') * 2 > count(*)) AS "remoteFirst",
    (mode() within group (order by coalesce(nullif(j."location_display", ''), nullif(j."locality", ''), nullif(j."region", ''), nullif(j."country_code", '')))) AS location,
    coalesce((select array_agg(distinct jc."value") from "jobs" j2 join "jobs_categories" jc on jc."_parent_id" = j2."id" where j2."company_slug" = j."company_slug" and j2."_status" = 'published' and (j2."valid_through" is null or j2."valid_through" > ${now.toISOString()})), array[]::varchar[]) AS categories
  FROM "jobs" j
  left join "companies" c on c."slug" = j."company_slug"
  left join "media" jm on jm."id" = j."company_logo_id"
  left join "media" cm on cm."id" = c."logo_id"
  WHERE j."_status" = 'published' AND (j."valid_through" IS NULL OR j."valid_through" > ${now.toISOString()}) AND j."company_slug" IS NOT NULL AND j."company_slug" <> ''
  GROUP BY j."company_slug"
  ORDER BY lower(max(j."company_name")), j."company_slug"`;

export function getCompanyDirectoryFromDb() {
  return cachedRead(
    () => rows<CompanyStats>(directorySql(new Date())),
    ["company-directory"],
    [READ_TAGS.jobs, READ_TAGS.companies]
  );
}
export function getCompanyJobsPageFromDb(
  slug: string,
  page: number,
  size: number
) {
  return cachedRead(
    async () => {
      const ids = await rows<{ id: number; total: number; noindex: boolean }>(
        sql`select j.id,count(*) over()::int total,bool_and(j.origin='bordfeed_sample') over() as noindex from jobs j where ${visible} and j.company_slug=${slug} order by j.published_at desc,j.slug,j.id limit ${size} offset ${(page - 1) * size}`
      );
      return {
        items: await hydrate(ids.map((r) => r.id)),
        totalJobs: ids[0]?.total ?? 0,
        noindex: ids[0]?.noindex ?? true,
      };
    },
    ["company-page", slug, String(page), String(size)],
    [READ_TAGS.jobs, READ_TAGS.companies]
  );
}
