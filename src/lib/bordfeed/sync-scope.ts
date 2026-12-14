import { sql } from "@payloadcms/db-postgres";
import type { Payload, Where } from "payload";
import type { Job } from "@/payload-types";
import type { MappedJob } from "./map-job";

async function queryRows<T>(payload: Payload, query: ReturnType<typeof sql>) {
  const db = payload.db as unknown as {
    drizzle: {
      execute: (statement: ReturnType<typeof sql>) => Promise<{ rows: T[] }>;
    };
  };
  return (await db.drizzle.execute(query)).rows;
}
async function lookup(payload: Payload, query: ReturnType<typeof sql>) {
  return (await queryRows<{ id: number }>(payload, query)).map((row) => row.id);
}
const values = (items: string[]) =>
  sql.join(
    [...new Set(items)].map((value) => sql`${value}`),
    sql`,`
  );

// Samples are a replaceable snapshot. A feed response is only a delta, so
// include the incoming ids (even blocked ones) and explicit removals.
// The newest draft owns its id even when the published record differs.
export async function syncJobs(
  payload: Payload,
  jobs: MappedJob[],
  removedIds?: ReadonlySet<string>
): Promise<Job[]> {
  const ids = [
    ...new Set([
      ...jobs.map((job) => job.bordfeedJobId),
      ...(removedIds ?? []),
    ]),
  ];
  const or: Where[] = [{ origin: { equals: "bordfeed_sample" } }];
  if (ids.length) {
    or.push({ bordfeedJobId: { in: ids } });
  }
  const result = await payload.find({
    collection: "jobs",
    draft: true,
    depth: 0,
    limit: 0,
    pagination: false,
    overrideAccess: true,
    where: { or },
  });
  return result.docs;
}
export async function hasPublishedFeed(payload: Payload) {
  const result = await payload.find({
    collection: "jobs",
    draft: true,
    depth: 0,
    limit: 1,
    pagination: false,
    overrideAccess: true,
    select: { origin: true },
    where: {
      and: [
        { origin: { equals: "bordfeed" } },
        { _status: { equals: "published" } },
      ],
    },
  });
  return result.docs.length > 0;
}

// Inspect only the slugs the planner actually assigned. A collision can
// produce another occupied suffix, so the caller rechecks new candidates.
export async function conflictingSlugs(
  payload: Payload,
  slugs: string[],
  ignored: number[]
) {
  if (!slugs.length) {
    return [];
  }
  const except = ignored.length
    ? sql`and id not in (${sql.join(
        ignored.map((id) => sql`${id}`),
        sql`,`
      )})`
    : sql``;
  const collisions = await queryRows<{ slug: string }>(
    payload,
    sql`select slug from (
 select id,slug from jobs where slug in (${values(slugs)})
 union select parent_id,version_slug from _jobs_v where latest and version_slug in (${values(slugs)})
 ) candidates where true ${except}`
  );
  return collisions.map((row) => row.slug);
}
export async function syncCompanies(payload: Payload, jobs: MappedJob[]) {
  const incoming = jobs.flatMap((job) => job.company ?? []);
  if (!incoming.length) {
    return [];
  }
  const names = incoming.map((company) => company.name.trim().toLowerCase());
  const domains = incoming.flatMap((company) => company.domain ?? []);
  const feedIds = incoming.flatMap(
    (company) => company.bordfeedCompanyId ?? []
  );
  const terms = [
    sql`slug in (${values(incoming.map((company) => company.slug))})`,
    sql`(origin in ('bordfeed','bordfeed_sample') and lower(trim(name)) in (${values(names)}))`,
  ];
  if (domains.length) {
    terms.push(sql`domain in (${values(domains)})`);
  }
  if (feedIds.length) {
    terms.push(sql`bordfeed_company_id in (${values(feedIds)})`);
  }
  const ids = await lookup(
    payload,
    sql`select id from companies where ${sql.join(terms, sql` or `)}`
  );
  if (!ids.length) {
    return [];
  }
  return (
    await payload.find({
      collection: "companies",
      depth: 0,
      overrideAccess: true,
      pagination: false,
      limit: ids.length,
      where: { id: { in: ids } },
    })
  ).docs;
}

// Check both live jobs and drafts, including manual jobs using a sample company.
export function orphanSamples(payload: Payload) {
  return lookup(
    payload,
    sql`select c.id from companies c where c.origin='bordfeed_sample'
 and not exists(select 1 from jobs j where j.company_id=c.id)
 and not exists(select 1 from _jobs_v v where v.latest and v.version_company_id=c.id)
 order by c.id limit 200`
  );
}
