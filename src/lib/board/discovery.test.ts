import { expect, test } from "vitest";

import type { JobListItem } from "@/lib/read/types";

import { discoveryGroups, discoveryPath } from "./discovery";

function makeCard(
  overrides: Partial<JobListItem> & Pick<JobListItem, "slug" | "title">
): JobListItem {
  return {
    careerLevel: [],
    categories: [],
    companyLogoUrl: null,
    companyName: "Example Co",
    companySlug: null,
    countryCode: null,
    employmentType: null,
    featured: false,
    id: overrides.slug,
    indexable: overrides.origin !== "bordfeed_sample",
    languages: [],
    locationDisplay: null,
    origin: "manual",
    publishedAt: null,
    remoteRegion: null,
    salaryCurrency: null,
    salaryMax: null,
    salaryMaxUsd: null,
    salaryMin: null,
    salaryMinUsd: null,
    seniority: null,
    validThrough: null,
    visaSponsorship: null,
    workplaceType: null,
    ...overrides,
  };
}

type DiscoveryGroup = ReturnType<typeof discoveryGroups>[number];
type GroupKind = DiscoveryGroup["kind"];

function groupsOfKind(groups: DiscoveryGroup[], kind: GroupKind) {
  return groups.filter((group) => group.kind === kind);
}

function groupContaining(
  groups: DiscoveryGroup[],
  kind: GroupKind,
  slug: string
): DiscoveryGroup | undefined {
  return groupsOfKind(groups, kind).find((group) =>
    group.jobs.some((job) => job.slug === slug)
  );
}

function sortedJobSlugs(group: DiscoveryGroup | undefined): string[] {
  return (group?.jobs ?? []).map((job) => job.slug).sort();
}

test("skill groups merge case variants and add each job once", () => {
  const groups = discoveryGroups([
    makeCard({
      skills: ["TypeScript", "typescript"],
      slug: "ts-a",
      title: "TypeScript A",
    }),
    makeCard({ skills: ["typescript"], slug: "ts-b", title: "TypeScript B" }),
    makeCard({ skills: ["TYPESCRIPT"], slug: "ts-c", title: "TypeScript C" }),
    makeCard({ skills: [""], slug: "ts-skip", title: "No skill" }),
  ]);
  const group = groupContaining(groups, "skill", "ts-a");

  expect(group?.slug).toBe("typescript");
  expect(group?.label.length).toBeGreaterThan(0);
  expect(sortedJobSlugs(group)).toEqual(["ts-a", "ts-b", "ts-c"]);
  expect(group?.jobs.filter((job) => job.slug === "ts-a")).toHaveLength(1);
  expect(groupContaining(groups, "skill", "ts-skip")).toBeUndefined();
});

test("skill groups keep C and its sharper siblings apart", () => {
  const groups = discoveryGroups([
    makeCard({ skills: ["C"], slug: "c-job", title: "C job" }),
    makeCard({ skills: ["C++"], slug: "cpp-job", title: "C++ job" }),
    makeCard({ skills: ["C#"], slug: "csharp-job", title: "C# job" }),
  ]);
  const cGroup = groupContaining(groups, "skill", "c-job");
  const cppGroup = groupContaining(groups, "skill", "cpp-job");
  const csharpGroup = groupContaining(groups, "skill", "csharp-job");

  expect(sortedJobSlugs(cGroup)).toEqual(["c-job"]);
  expect(sortedJobSlugs(cppGroup)).toEqual(["cpp-job"]);
  expect(sortedJobSlugs(csharpGroup)).toEqual(["csharp-job"]);
  expect(new Set([cGroup?.slug, cppGroup?.slug, csharpGroup?.slug]).size).toBe(
    3
  );
});

test("salary groups follow the USD midpoint across each boundary", () => {
  const paid = (slug: string, min: number, max: number) =>
    makeCard({
      salaryMaxUsd: max,
      salaryMinUsd: min,
      slug,
      title: slug,
    });
  const groups = discoveryGroups([
    paid("under-a", 20_000, 40_000),
    paid("under-b", 0, 90_000),
    paid("fifty-a", 40_000, 60_000),
    paid("fifty-b", 60_000, 80_000),
    paid("hundred-a", 90_000, 110_000),
    paid("hundred-b", 120_000, 140_000),
    paid("hundredfifty-a", 140_000, 160_000),
    paid("hundredfifty-b", 170_000, 190_000),
    paid("over-a", 190_000, 210_000),
    paid("over-b", 240_000, 260_000),
    makeCard({ slug: "unpaid", title: "Unpaid" }),
  ]);
  const salarySlug = (slug: string) =>
    groupContaining(groups, "salary", slug)?.slug;

  expect(salarySlug("under-a")).toBe(salarySlug("under-b"));
  expect(salarySlug("fifty-a")).toBe(salarySlug("fifty-b"));
  expect(salarySlug("hundred-a")).toBe(salarySlug("hundred-b"));
  expect(salarySlug("hundredfifty-a")).toBe(salarySlug("hundredfifty-b"));
  expect(salarySlug("over-a")).toBe(salarySlug("over-b"));
  expect(
    new Set([
      salarySlug("under-a"),
      salarySlug("fifty-a"),
      salarySlug("hundred-a"),
      salarySlug("hundredfifty-a"),
      salarySlug("over-a"),
    ]).size
  ).toBe(5);
  expect(sortedJobSlugs(groupContaining(groups, "salary", "under-a"))).toEqual([
    "under-a",
    "under-b",
  ]);
  expect(groupContaining(groups, "salary", "unpaid")).toBeUndefined();
});

test("salary groups convert manual USD and foreign salaries via usdBounds", () => {
  const groups = discoveryGroups([
    // Manual USD job: raw salary present but no pre-computed USD fields.
    makeCard({
      salaryCurrency: "USD",
      salaryMax: 80_000,
      salaryMin: 60_000,
      slug: "manual-usd",
      title: "Manual USD",
    }),
    // Foreign job: EUR 90k-100k has raw midpoint $95k (wrong band),
    // but converted (1 EUR = 1.1 USD) midpoint is $104.5k -> $100k-$150k.
    makeCard({
      origin: "manual",
      salaryCurrency: "EUR",
      salaryMax: 100_000,
      salaryMin: 90_000,
      slug: "foreign-eur",
      title: "Foreign EUR",
    }),
    // Foreign single-bound job: GBP 160k raw is $150k-$200k, but
    // converted (1 GBP = 1.28 USD) $204.8k -> $200k and up.
    makeCard({
      salaryCurrency: "GBP",
      salaryMax: null,
      salaryMin: 160_000,
      slug: "foreign-gbp-min",
      title: "Foreign GBP min only",
    }),
    // Manual USD single-bound job.
    makeCard({
      salaryCurrency: "USD",
      salaryMax: 40_000,
      salaryMin: null,
      slug: "manual-usd-max",
      title: "Manual USD max only",
    }),
    // USD fields still take precedence over raw foreign amounts.
    makeCard({
      salaryCurrency: "EUR",
      salaryMax: 999_000,
      salaryMaxUsd: 90_000,
      salaryMin: 900_000,
      salaryMinUsd: 70_000,
      slug: "usd-precedence",
      title: "USD precedence",
    }),
  ]);
  const salarySlug = (slug: string) =>
    groupContaining(groups, "salary", slug)?.slug;

  // $70k midpoint -> $50k to under $100k, same as usd-precedence ($80k).
  expect(salarySlug("manual-usd")).toBe(salarySlug("usd-precedence"));
  // EUR converted midpoint $104.5k, GBP min-only $204.8k, USD max-only $40k
  // must each land in a different band from the $50k-$100k group and
  // from one another.
  const bands = [
    salarySlug("manual-usd"),
    salarySlug("foreign-eur"),
    salarySlug("foreign-gbp-min"),
    salarySlug("manual-usd-max"),
  ];
  expect(bands.every(Boolean)).toBe(true);
  expect(new Set(bands).size).toBe(4);
});

test("hiring groups use card companies and add each job once", () => {
  const groups = discoveryGroups([
    makeCard({
      categories: ["Engineering", "engineering"],
      companyName: "Acme Example Ltd",
      companySlug: "acme-example",
      slug: "hire-a",
      title: "Hire A",
    }),
    makeCard({
      categories: ["Engineering"],
      companyName: "Acme Example Ltd",
      companySlug: "acme-example",
      slug: "hire-b",
      title: "Hire B",
    }),
    makeCard({
      categories: ["Engineering"],
      companyName: "Acme Example Ltd",
      companySlug: "acme-example",
      slug: "hire-c",
      title: "Hire C",
    }),
    makeCard({
      categories: ["Engineering"],
      companySlug: null,
      slug: "hire-no-company",
      title: "No company",
    }),
    makeCard({
      categories: ["Design"],
      companyName: "Beta Example",
      companySlug: "beta-example",
      slug: "hire-other",
      title: "Other hire",
    }),
  ]);
  const hiring = groupContaining(groups, "hiring", "hire-a");
  const other = groupContaining(groups, "hiring", "hire-other");

  expect(sortedJobSlugs(hiring)).toEqual(["hire-a", "hire-b", "hire-c"]);
  expect(hiring?.jobs.filter((job) => job.slug === "hire-a")).toHaveLength(1);
  expect(groupContaining(groups, "hiring", "hire-no-company")).toBeUndefined();
  expect(other?.slug).not.toBe(hiring?.slug);
  expect(sortedJobSlugs(other)).toEqual(["hire-other"]);
});

test("sample jobs stay out of every group and thin groups stay unindexed", () => {
  const sample = makeCard({
    categories: ["Data"],
    companySlug: "acme-example",
    origin: "bordfeed_sample",
    salaryMaxUsd: 140_000,
    salaryMinUsd: 120_000,
    skills: ["Go"],
    slug: "sample-job",
    title: "Sample job",
  });
  const groups = discoveryGroups([
    sample,
    makeCard({ skills: ["Go"], slug: "go-a", title: "Go A" }),
    makeCard({ skills: ["Go"], slug: "go-b", title: "Go B" }),
    makeCard({ skills: ["Rust"], slug: "rust-a", title: "Rust A" }),
    makeCard({ skills: ["Rust"], slug: "rust-b", title: "Rust B" }),
    makeCard({ skills: ["Rust"], slug: "rust-c", title: "Rust C" }),
  ]);

  expect(
    groups.flatMap((group) => group.jobs.map((job) => job.slug))
  ).not.toContain("sample-job");
  expect(groupContaining(groups, "skill", "go-a")?.indexable).toBe(false);
  expect(groupContaining(groups, "skill", "rust-a")?.indexable).toBe(true);
  expect(groupContaining(groups, "salary", "sample-job")).toBeUndefined();
  expect(groupContaining(groups, "hiring", "sample-job")).toBeUndefined();
});

test("empty and bare pools yield no groups", () => {
  expect(discoveryGroups([])).toEqual([]);
  expect(
    discoveryGroups([makeCard({ slug: "bare", title: "Bare job" })])
  ).toEqual([]);
});

test("Unicode skills retain distinct, round-trippable paths", () => {
  const groups = discoveryGroups([
    makeCard({
      slug: "lang",
      title: "Role",
      skills: ["日本語", "Go 日本語", "Go", "Café", "Cafe\u0301"],
    }),
  ]);
  expect(groups.map((g) => g.slug).sort()).toEqual([
    "café",
    "go",
    "go-日本語",
    "日本語",
  ]);
  for (const group of groups) {
    expect(decodeURIComponent(discoveryPath(group))).toBe(
      `/browse/skill/${group.slug}`
    );
  }
});
