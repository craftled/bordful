import { slugifyTaxonomyValue } from "@/lib/board/paths";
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
const salaryBands = [
  [50_000, "Under $50k"],
  [100_000, "$50k to under $100k"],
  [150_000, "$100k to under $150k"],
  [200_000, "$150k to under $200k"],
  [Number.POSITIVE_INFINITY, "$200k and up"],
] as const;

function salaryBand(job: JobListItem) {
  const { salaryMinUsd: low, salaryMaxUsd: high } = job;
  const amount =
    low !== null && high !== null ? (low + high) / 2 : (low ?? high);
  if (!amount || amount <= 0) {
    return;
  }
  return salaryBands.find(([limit]) => amount < limit)?.[1];
}

export function discoveryPath(group: DiscoveryGroup) {
  return `/browse/${group.kind}/${group.slug}`;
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
      const slug = slugifyTaxonomyValue(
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
