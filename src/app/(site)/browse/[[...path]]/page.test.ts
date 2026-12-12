import { expect, test, vi } from "vitest";
import { generateMetadata } from "./page";

vi.mock("@/lib/read", () => ({
  getSiteSettings: () => ({ board: { jobsPerPage: 5 } }),
}));
vi.mock("@/components/board/board-shell", () => ({ BoardShell: vi.fn() }));
vi.mock("@/lib/seo/queries", () => ({
  getSitemapJobs: () =>
    Array.from({ length: 7 }, (_, i) => ({
      id: String(i),
      indexable: true,
      skills: ["日本語"],
      categories: ["Engineering"],
      companyName: "Acme",
      companySlug: "acme",
      salaryCurrency: null,
      salaryMinUsd: null,
      salaryMaxUsd: null,
    })),
}));
function metadata(...path: string[]) {
  return generateMetadata({ params: Promise.resolve({ path }) });
}

const slug = encodeURIComponent("日本語");
test.each([slug, "日本語"])(
  "paginated canonical for skill %s",
  async (segment) => {
    const data = await metadata("skill", segment, "page", "2");
    expect(data.alternates?.canonical).toBe(`/browse/skill/${slug}/page/2`);
  }
);
test.each(["0", "1", "03", "3", "oops"])(
  "rejects invalid page %s",
  async (invalid) => {
    await expect(metadata("skill", slug, "page", invalid)).rejects.toThrow(
      "404"
    );
  }
);
test("company pages count unique companies before slicing", async () => {
  await expect(metadata("hiring", "engineering", "page", "2")).rejects.toThrow(
    "404"
  );
});
