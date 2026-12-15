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
  overlap: boolean;
}

const eligible = sql`${visible} and j.origin<>'bordfeed_sample'`;
function listingSource(group: BrowseGroup) {
  const values = sql.join(
    group.labels.map((label) => sql`${label}`),
    sql`,`
  );
  if (group.kind === "hiring") {
    return sql`jobs j where ${eligible} and coalesce(j.company_slug,'')<>'' and j.id in (select _parent_id from jobs_categories where value in (${values}))`;
  }
  if (group.kind === "salary") {
    return sql`jobs j where ${eligible} and browse_band(j.salary_min_usd,j.salary_max_usd,j.salary_min,j.salary_max,j.salary_currency)=${group.label}`;
  }
  const short = group.labels.every((label) => Buffer.byteLength(label) <= 1024);
  const ids = sql`select _parent_id from jobs_skills where ${short ? sql`octet_length(value)<=1024 and` : sql``} value collate "C" in (${values})`;
  // With a small vocabulary the planner overestimates rare aliases. On the
  // last page a date-first plan can walk the entire board from the oldest
  // end. Keep the candidate IDs on the outside of the join for small groups.
  if (group.count <= 10_000) {
    return sql`(select distinct _parent_id from (${ids}) matches) skills
      cross join lateral (select j.id,j.slug,j.title,j.company_name,j.published_at
        from jobs j where j.id=skills._parent_id and ${eligible} offset 0) j`;
  }
  return sql`jobs j where ${eligible} and j.id in (${ids})`;
}

// Read raw votes and duplicate corrections in the same snapshot. No job or
// child table scans, even when every skill has multiple spellings.
export const getBrowseGroups = cache(
  async (kindFilter?: string, slugFilter?: string) => {
    const filtered = kindFilter && slugFilter;
    const raw = filtered
      ? sql`and kind=${kindFilter} and md5(browse_slug(label))=md5(${slugFilter})`
      : sql``;
    const corrections = filtered
      ? sql`and kind=${kindFilter} and md5(slug)=md5(${slugFilter})`
      : sql``;
    const counts = await rows<Count>(sql`
    select kind,label,sum(amount) amount,false as overlap from browse_counts
      where expires>now() ${raw} group by kind,label
    union all
    select kind,slug,sum(amount),true from browse_overlap
      where expires>now() ${corrections} group by kind,slug
    order by overlap,amount desc,label
  `);
    const groups = new Map<string, BrowseGroup>();
    for (const { kind, label, amount, overlap } of counts) {
      if (overlap) {
        const group = groups.get(`${kind}/${label}`);
        if (group) {
          group.count -= Number(amount);
        }
        continue;
      }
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
      group.indexable = group.count >= MIN_INDEXED_ARCHIVE_JOBS;
    }
    return [...groups.values()].sort(
      (a, b) => b.count - a.count || a.label.localeCompare(b.label)
    );
  }
);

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
 from ${listingSource(group)}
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
  const jobs = await rows<Listing>(
    sql`select j.id,j.slug,j.title,j.company_name as "companyName" from ${listingSource(group)} order by ${order} limit ${take} offset ${offset}`
  );
  return {
    companies: undefined,
    jobs: reverse ? jobs.reverse() : jobs,
    total: group.count,
  };
}
