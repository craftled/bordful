import { usdBounds } from "@/lib/board/filter";
import { MIN_INDEXED_ARCHIVE_JOBS } from "@/lib/board/taxonomy";
import type { JobListItem } from "@/lib/read/types";

export const discoveryTitles = {
  hiring: "Companies hiring by role",
  salary: "Jobs by salary",
  skill: "Jobs by skill",
};

export interface DiscoveryGroup {
  indexable: boolean;
  jobs: JobListItem[];
  kind: keyof typeof discoveryTitles;
  label: string;
  slug: string;
}

const LEADING_DOT = /^\./u;
// Keep every Unicode letter/number/mark (ASCII output is identical to the
// a-z0-9 slugifier): non-ASCII skills must not collapse to empty/colliding
// slugs. NFC so canonically-equivalent spellings share one route.
const NON_SLUG_RE = /^[^\p{L}\p{N}\p{M}]+|[^\p{L}\p{N}\p{M}]+$/gu;
const SEPARATOR_RE = /[^\p{L}\p{N}\p{M}]+/gu;

function slugifyDiscoveryValue(value: string): string {
  return value
    .normalize("NFC")
    .trim()
    .toLowerCase()
    .replace(SEPARATOR_RE, "-")
    .replace(NON_SLUG_RE, "");
}
const salaryBands = [
  [50_000, "Under $50k"],
  [100_000, "$50k to under $100k"],
  [150_000, "$100k to under $150k"],
  [200_000, "$150k to under $200k"],
  [Number.POSITIVE_INFINITY, "$200k and up"],
] as const;

function salaryBand(job: JobListItem) {
  const bounds = usdBounds(job);
  if (!bounds) {
    return;
  }
  const amount = (bounds[0] + bounds[1]) / 2;
  if (!amount || amount <= 0) {
    return;
  }
  return salaryBands.find(([limit]) => amount < limit)?.[1];
}

export function discoveryPath(group: DiscoveryGroup) {
  // Percent-encode so non-ASCII slugs are valid URIs; Next decodes params
  // before matching, and ASCII slugs are left byte-for-byte unchanged.
  return `/browse/${group.kind}/${encodeURIComponent(group.slug)}`;
}

export function discoveryGroups(jobs: JobListItem[]): DiscoveryGroup[] {
  const groups = new Map<string, DiscoveryGroup>();
  for (const job of jobs) {
    if (!job.indexable) {
      continue;
    }
    const seen = new Set<string>();
    function add(kind: DiscoveryGroup["kind"], raw: string) {
      const label = raw.trim();
      const slug = slugifyDiscoveryValue(
        label
          .replaceAll("+", " plus ")
          .replaceAll("#", " sharp ")
          .replace(LEADING_DOT, "dot ")
      );
      const key = `${kind}/${slug}`;
      if (!slug || seen.has(key)) {
        return;
      }
      seen.add(key);
      const group = groups.get(key) ?? {
        kind,
        slug,
        label,
        jobs: [] as JobListItem[],
        indexable: false,
      };
      group.jobs.push(job);
      group.indexable = group.jobs.length >= MIN_INDEXED_ARCHIVE_JOBS;
      groups.set(key, group);
    }
    for (const skill of job.skills ?? []) {
      add("skill", skill);
    }
    if (job.companySlug) {
      for (const category of job.categories) {
        add("hiring", category);
      }
    }
    const band = salaryBand(job);
    if (band) {
      add("salary", band);
    }
  }
  return [...groups.values()].sort(
    (a, b) => b.jobs.length - a.jobs.length || a.label.localeCompare(b.label)
  );
}
