import { expect, test, vi } from "vitest";
import { generateMetadata } from "./page";

vi.mock("@/lib/read", () => ({
  getSiteSettings: () => ({ board: { jobsPerPage: 5 } }),
}));
vi.mock("@/components/board/board-shell", () => ({ BoardShell: vi.fn() }));
vi.mock("@/lib/read/browse", () => ({
  getBrowseGroups: () => [
    {
      kind: "skill",
      slug: "日本語",
      label: "日本語",
      indexable: true,
      count: 7,
    },
    {
      kind: "hiring",
      slug: "engineering",
      label: "Engineering",
      indexable: true,
      count: 7,
    },
  ],
  browsePage: (group: { kind: string }) => ({
    total: group.kind === "hiring" ? 1 : 7,
    jobs: [],
  }),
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

test.each(["1", "2", "01", "invalid"])(
  "rejects noncanonical or absent directory page %s",
  async (page) => {
    await expect(metadata("page", page)).rejects.toThrow("404");
  }
);
