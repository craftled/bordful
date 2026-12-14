import { beforeEach, expect, test, vi } from "vitest";
import type { JobListItem } from "@/lib/read/types";
import { isNegotiatedPath, markdownRewrite } from "@/proxy";
import { boardPageMarkdown } from "./agent-board-pages";
import { llmsTxt } from "./agent-docs";
import { BOARD_AGENT_PAGE_PATHS } from "./agent-docs-paths";

const siteUrl = "http://localhost:3000";
const { jobs } = vi.hoisted(() => ({ jobs: [] as JobListItem[] }));

vi.mock("@/lib/read/browse", () => ({
  getBrowseGroups: async () => {
    const { discoveryGroups } = await import("@/lib/board/discovery");
    return discoveryGroups(jobs).map((group) => ({
      ...group,
      count: group.jobs.length,
    }));
  },
}));
function job(
  overrides: Partial<JobListItem> & { skills?: string[] }
): JobListItem {
  return {
    applyHref: null,
    careerLevel: [],
    categories: ["Engineering"],
    companyLogoUrl: null,
    companyName: "Example Co",
    companySlug: "example-co",
    countryCode: "US",
    employmentType: "full-time",
    featured: false,
    id: "1",
    indexable: true,
    languages: ["en"],
    locationDisplay: null,
    origin: "bordfeed",
    publishedAt: "2026-11-15T00:00:00.000Z",
    remoteRegion: null,
    salaryCurrency: "USD",
    salaryMax: 80_000,
    salaryMaxUsd: null,
    salaryMin: 60_000,
    salaryMinUsd: 60_000,
    seniority: "senior",
    slug: "job-1",
    title: "Role",
    validThrough: null,
    visaSponsorship: null,
    workplaceType: null,
    ...overrides,
  } as JobListItem;
}

beforeEach(() => {
  jobs.length = 0;
  jobs.push(
    job({ id: "1", skills: ["TypeScript", "React [x]"] }),
    job({ id: "2", slug: "job-2", skills: ["TypeScript"] })
  );
});

test("/browse index markdown groups discovery links with counts", async () => {
  const md = (await boardPageMarkdown("/browse", siteUrl)) ?? "";
  expect(md.startsWith("# Browse jobs\n")).toBe(true);
  expect(md).toContain("## Jobs by skill");
  expect(md).toContain(`[TypeScript](${siteUrl}/browse/skill/typescript) 2`);
  expect(md).toContain(`[React \\[x\\]](${siteUrl}/browse/skill/react-x) 1`);
  expect(md).toContain("## Companies hiring by role");
  expect(md).toContain(`[Engineering](${siteUrl}/browse/hiring/engineering) 2`);
  expect(md).toContain("## Jobs by salary");
  expect(md).toContain(
    `[$50k to under $100k](${siteUrl}/browse/salary/50k-to-under-100k) 2`
  );
  expect(md).not.toContain("[Selection](https://evil.example)");
});

test("/browse markdown empty state mirrors HTML and subpaths are not board index", async () => {
  jobs.length = 0;
  const md = (await boardPageMarkdown("/browse", siteUrl)) ?? "";
  expect(md).toContain(
    "There are no jobs to browse by skill, salary or role yet."
  );
  expect(
    await boardPageMarkdown("/browse/skill/typescript", siteUrl)
  ).toBeNull();
});

test("llms.txt registers /browse and proxy negotiates only the index", () => {
  expect(BOARD_AGENT_PAGE_PATHS).toContain("/browse");
  expect(llmsTxt(siteUrl)).toContain(`[Browse jobs](${siteUrl}/browse.md)`);
  expect(markdownRewrite("/browse", "text/markdown")).toBe("/pages-md/browse");
  expect(markdownRewrite("/browse.md", "text/html")).toBe("/pages-md/browse");
  expect(markdownRewrite("/browse", "text/html")).toBeNull();
  expect(
    markdownRewrite("/browse/skill/typescript", "text/markdown")
  ).toBeNull();
  expect(markdownRewrite("/browse/skill/typescript.md", "text/markdown")).toBe(
    "/pages-md/browse/skill/typescript"
  );
  // The .md rewrite resolves via pages-md 404 for subpaths, but HTML+Accept does not negotiate.
  expect(isNegotiatedPath("/browse")).toBe(true);
  expect(isNegotiatedPath("/browse/skill/typescript")).toBe(false);
});
