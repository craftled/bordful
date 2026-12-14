import { expect, test, vi } from "vitest";
import { sitemapFile, sitemapIndex } from "./sitemap-files";

const { rows, sections } = vi.hoisted(() => ({
  rows: vi.fn(),
  sections: vi.fn(),
}));
vi.mock("@/lib/read/board-db", () => ({ rows, visible: true }));
vi.mock("@/lib/read/browse", () => ({
  getBrowseGroups: () => [
    { kind: "skill", slug: "java", indexable: true },
    { kind: "skill", slug: "thin", indexable: false },
  ],
}));
vi.mock("./section-sitemap", () => ({ default: sections }));
vi.mock("@/config/server-url", () => ({
  resolveServerUrl: () => "https://example.org",
}));

test("small boards retain one URL set with escaped locations", async () => {
  rows.mockResolvedValueOnce([{ jobs: 5000, companies: 45 }]);
  sections.mockResolvedValueOnce([{ url: "https://example.org/jobs/a&b" }]);
  const response = await sitemapIndex();
  expect(await response.text()).toContain(
    "<loc>https://example.org/jobs/a&amp;b</loc>"
  );
  expect(sections).toHaveBeenCalledWith(true);
});

test("a large sitemap lists every ID window without fetching job records", async () => {
  rows.mockResolvedValueOnce([{ jobs: 10_000_001, companies: 50_000 }]);
  const response = await sitemapIndex();
  const body = await response.text();
  expect(body.split("<sitemap>")).toHaveLength(205);
  expect(body).toContain("/sitemap/sections.xml");
  expect(body).toContain("/sitemap/browse-0.xml");
  const browse = await (await sitemapFile("browse-0.xml")).text();
  expect(browse).toContain("/browse/skill/java");
  expect(browse).not.toContain("thin");
  expect(body).toContain("/sitemap/jobs-200.xml");
  expect(body).not.toContain("/sitemap/jobs-201.xml");
  expect(body).toContain("/sitemap/companies-0.xml");
  expect(body).not.toContain("/sitemap/companies-1.xml");
});

test("job files retain lastmod and reject malformed paths", async () => {
  rows.mockResolvedValueOnce([
    { slug: "job-50001", published: "2026-01-02T00:00:00Z" },
  ]);
  const body = await (await sitemapFile("jobs-1.xml")).text();
  expect(body).toContain(
    "/jobs/job-50001</loc><lastmod>2026-01-02T00:00:00.000Z</lastmod>"
  );
  expect((await sitemapFile("jobs--1.xml")).status).toBe(404);
  expect((await sitemapFile("companies-00.xml")).status).toBe(404);
});
