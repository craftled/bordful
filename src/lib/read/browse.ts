import { sql } from "@payloadcms/db-postgres";
import { cache } from "react";
import type { DiscoveryGroup } from "@/lib/board/discovery";
import { discoverySlug } from "@/lib/board/discovery";
import { MIN_INDEXED_ARCHIVE_JOBS } from "@/lib/board/taxonomy";
import { rows, visible } from "./board-db";

export interface BrowseGroup extends Omit<DiscoveryGroup, "jobs"> {
  count: number;
  labels: string[];
}
interface Count {
  amount: string;
  kind: BrowseGroup["kind"];
  label: string;
}

const eligible = sql`${visible} and j.origin<>'bordfeed_sample'`;
function predicate(group: BrowseGroup) {
  const values = sql.join(
    group.labels.map((label) => sql`${label}`),
    sql`,`
  );
  if (group.kind === "hiring") {
    return sql`coalesce(j.company_slug,'')<>'' and j.id in (select _parent_id from jobs_categories where value in (${values}))`;
  }
  if (group.kind === "salary") {
    return sql`browse_band(j.salary_min_usd,j.salary_max_usd,j.salary_min,j.salary_max,j.salary_currency)=${group.label}`;
  }
  const short = group.labels.every((label) => Buffer.byteLength(label) <= 1024);
  return sql`j.id in (select _parent_id from jobs_skills where ${short ? sql`octet_length(value)<=1024 and` : sql``} value collate "C" in (${values}))`;
}

// Keep Unicode normalization in one place. Different spellings of the same
// slug can occur on one job, so only those groups need a distinct job count.
export const getBrowseGroups = cache(async () => {
  const counts = await rows<Count>(
    sql`select kind,label,sum(amount) amount from browse_counts where expires>now() group by kind,label order by sum(amount) desc,label`
  );
  const groups = new Map<string, BrowseGroup>();
  for (const { kind, label, amount } of counts) {
    const slug = discoverySlug(label);
    if (!slug) {
      continue;
    }
    const key = `${kind}/${slug}`;
    const group = groups.get(key) ?? {
      kind,
      label: label.trim(),
      slug,
      labels: [] as string[],
      indexable: false,
      count: 0,
    };
    group.labels.push(label);
    group.count += Number(amount);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    if (group.labels.length > 1) {
      // biome-ignore lint/performance/noAwaitInLoops: Bound concurrent aggregate queries.
      const [result] = await rows<{ n: string }>(
        sql`select count(*) n from jobs j where ${eligible} and ${predicate(group)}`
      );
      group.count = Number(result?.n ?? 0);
    }
    group.indexable = group.count >= MIN_INDEXED_ARCHIVE_JOBS;
  }
  return [...groups.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label)
  );
});

interface Company {
  count: number;
  name: string;
  slug: string;
}
interface Listing {
  companyName: string;
  id: number;
  slug: string;
  title: string;
}
async function hiring(group: BrowseGroup, limit: number, start: number) {
  const companies = await rows<Company & { total: string }>(sql`
 with employers as (
 select distinct on (j.company_slug) j.company_slug slug,j.company_name name,
 (count(*) over(partition by j.company_slug))::int as count
 from jobs j where ${eligible} and ${predicate(group)}
 order by j.company_slug,j.published_at desc,j.id desc)
 select *,count(*) over() total from employers order by lower(name),slug limit ${limit} offset ${start}`);
  return {
    companies,
    jobs: [] as Listing[],
    total: Number(companies[0]?.total ?? 0),
  };
}
export async function browsePage(
  group: BrowseGroup,
  page: number,
  limit: number
) {
  const start = (page - 1) * limit;
  if (start >= group.count) {
    return null;
  }
  if (group.kind === "hiring") {
    return hiring(group, limit, start);
  }
  const take = Math.min(limit, group.count - start);
  const reverse = start > group.count / 2;
  const order = reverse
    ? sql`j.published_at,j.id`
    : sql`j.published_at desc,j.id desc`;
  const offset = reverse ? group.count - start - take : start;
  const jobs =
    await rows<Listing>(sql`select j.id,j.slug,j.title,j.company_name as "companyName" from jobs j
 where ${eligible} and ${predicate(group)} order by ${order} limit ${take} offset ${offset}`);
  return {
    companies: undefined,
    jobs: reverse ? jobs.reverse() : jobs,
    total: group.count,
  };
}
