import { sql } from "@payloadcms/db-postgres";
import { cache } from "react";
import type { BoardFacets, BoardFacetValue } from "@/lib/board/filter";
import type { TaxonomyKind } from "@/lib/board/paths";
import {
  buildTaxonomyArchivePath,
  slugifyTaxonomyValue,
} from "@/lib/board/paths";
import type { TaxonomyCounts } from "@/lib/board/taxonomy";
import { SENIORITY_LEVEL, taxonomyLabel } from "@/lib/board/taxonomy";
import type { JobSeniority, JobWorkplaceType } from "@/lib/domain/job-vocab";
import { JOB_WORKPLACE_LABELS, SALARY_BAND_IDS } from "@/lib/domain/job-vocab";
import { rows, visible } from "./board-db";
import { cachedRead } from "./cache";
import { READ_TAGS } from "./tags";

type Counts = Map<string, number>;
function add(map: Counts, key: string | null | undefined, n: number) {
  if (key) {
    map.set(key, (map.get(key) ?? 0) + n);
  }
}
function sorted(map: Counts): BoardFacetValue[] {
  return [...map]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}
function taxonomyValues(map: Counts, kind: TaxonomyKind) {
  return sorted(map).map(({ value: slug, count }) => ({
    slug,
    count,
    label: taxonomyLabel(kind, slug),
    href: buildTaxonomyArchivePath(kind, slug),
  }));
}
interface Bucket {
  data: [
    string | null,
    JobSeniority | null,
    JobWorkplaceType | null,
    string | null,
    boolean,
    boolean,
    boolean,
    boolean,
    boolean,
    boolean,
    boolean,
    boolean,
  ];
  n: string;
}
interface Extra {
  kind: string;
  label: string;
  n: string;
  value: string;
}
// Job counters are maintained by statement triggers. Array facets live on
// child rows, so deduplicate repeated values per job before counting.
const COUNTRY = /^[a-z]{2}$/u;
async function readSummary() {
  const [buckets, extras] = await Promise.all([
    rows<Bucket>(
      sql`select facets as data,sum(amount) as n from board_counts where expires>now() group by facets`
    ),
    rows<Extra>(sql`
  select 'category' kind,lower(trim(c.value)) value,min(trim(c.value)) label,count(distinct j.id) n
    from jobs_categories c join jobs j on j.id=c._parent_id where ${visible} and trim(c.value)<>'' group by 2
  union all select 'language',lower(trim(l.value)),null,count(distinct j.id)
    from jobs_languages l join jobs j on j.id=l._parent_id where ${visible} and trim(l.value)<>'' group by 2
  union all select 'level',c.value::text,j.seniority::text,count(distinct j.id)
    from jobs_career_level c join jobs j on j.id=c.parent_id where ${visible} group by 2,3
  union all select 'languageJobs',null,null,count(distinct j.id)
    from jobs_languages l join jobs j on j.id=l._parent_id where ${visible} and trim(l.value)<>''
  union all select 'levelJobs',null,null,count(distinct j.id)
    from jobs_career_level c join jobs j on j.id=c.parent_id where ${visible} and j.seniority is null
 `),
  ]);
  const types: Counts = new Map(),
    seniority: Counts = new Map(),
    levels: Counts = new Map(),
    locations: Counts = new Map(),
    languages: Counts = new Map(),
    workplaces = new Map<JobWorkplaceType, number>();
  const coverage = { type: 0, language: 0, level: 0, location: 0 };
  let total = 0,
    indexable = 0;
  const facets: BoardFacets = {
    types: [],
    languages: [],
    categories: [],
    seniority: [],
    salary: SALARY_BAND_IDS.map((value) => ({ value, count: 0 })),
    remote: 0,
    featured: 0,
    visa: 0,
  };
  function countBucket({ data, n }: Bucket) {
    const [type, role, place, country, featured, visa] = data;
    const count = Number(n);
    total += count;
    if (!data[10]) {
      indexable += count;
    }
    add(types, type, count);
    add(seniority, role, count);
    if (type) {
      coverage.type += count;
    }
    const level = role ? SENIORITY_LEVEL[role] : null;
    if (level) {
      add(levels, slugifyTaxonomyValue(level), count);
      coverage.level += count;
    }
    if (place) {
      workplaces.set(place, (workplaces.get(place) ?? 0) + count);
    }
    if (place === "remote") {
      facets.remote += count;
      add(locations, "remote", count);
    }
    countLocation(country, place, count);
    countOptions(data, featured, visa, count);
  }
  function countLocation(
    country: string | null,
    place: JobWorkplaceType | null,
    count: number
  ) {
    const hasCountry = country && COUNTRY.test(country);
    if (hasCountry) {
      add(locations, country, count);
    }
    if (hasCountry || place === "remote") {
      coverage.location += count;
    }
  }
  function countOptions(
    data: Bucket["data"],
    featured: boolean,
    visa: boolean,
    count: number
  ) {
    if (featured) {
      facets.featured += count;
    }
    if (visa) {
      facets.visa += count;
    }
    for (const [i, band] of facets.salary.entries()) {
      if (data[i + 6]) {
        band.count += count;
      }
    }
  }
  function countExtra({ kind, value, label, n }: Extra) {
    const count = Number(n);
    if (kind === "category") {
      facets.categories.push({ value, label, count });
    }
    if (kind === "language") {
      facets.languages.push({ value, count });
      add(languages, slugifyTaxonomyValue(value), count);
    }
    if (kind === "level" && value !== SENIORITY_LEVEL[label as JobSeniority]) {
      add(levels, slugifyTaxonomyValue(value), count);
    }
    if (kind === "levelJobs") {
      coverage.level += count;
    }
    if (kind === "languageJobs") {
      coverage.language += count;
    }
  }
  for (const bucket of buckets) {
    countBucket(bucket);
  }
  for (const extra of extras) {
    countExtra(extra);
  }
  for (const list of [facets.categories, facets.languages]) {
    list.sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  }
  facets.types = sorted(types);
  facets.seniority = sorted(seniority);
  const taxonomy: TaxonomyCounts = {
    languages: taxonomyValues(languages, "language"),
    locations: taxonomyValues(locations, "location"),
    types: taxonomyValues(types, "type"),
    levels: taxonomyValues(levels, "level"),
  };
  return {
    total,
    indexable,
    coverage,
    facets,
    taxonomy,
    workplaces: [...workplaces].map(([type, count]) => ({
      type,
      count,
      label: JOB_WORKPLACE_LABELS[type],
    })),
  };
}
export const boardSummary = cache(function loadSummary() {
  return cachedRead(readSummary, ["board-summary-v1"], [READ_TAGS.jobs]);
});
