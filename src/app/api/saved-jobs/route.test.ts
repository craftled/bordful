import { beforeEach, expect, test, vi } from "vitest";
import { parseSavedJobSlugs } from "./slugs";

const find = vi.fn();

vi.mock("@payload-config", () => ({ default: {} }));
vi.mock("payload", () => ({
  getPayload: async () => ({ find }),
}));

const { GET } = await import("./route");

beforeEach(() => {
  find.mockReset();
  find.mockResolvedValue({
    docs: [
      {
        applyEmail: null,
        applyUrl: "https://example.com/apply",
        companyName: "Acme",
        id: "1",
        internalNotes: "secret",
        slug: "a",
        title: "Role a",
      },
    ],
  });
});

test("parses, dedupes and validates slugs, bounded at 100", () => {
  expect(parseSavedJobSlugs(null)).toEqual([]);
  expect(parseSavedJobSlugs(" a,b,,a,../x,Bad Slug ")).toEqual(["a", "b"]);
  expect(
    parseSavedJobSlugs(Array.from({ length: 101 }, (_, i) => `s${i}`).join(","))
  ).toBeNull();
});

test("GET looks up public jobs by slug without overriding access", async () => {
  const res = await GET(new Request("http://x/api/saved-jobs?slugs=a,b"));
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.jobs).toHaveLength(1);
  expect(body.jobs[0].slug).toBe("a");
  expect(JSON.stringify(body)).not.toContain("secret");
  expect(JSON.stringify(body)).not.toContain("internalNotes");
  const arg = find.mock.calls[0]?.[0];
  expect(arg).toMatchObject({
    collection: "jobs",
    draft: false,
    overrideAccess: false,
    where: { slug: { in: ["a", "b"] } },
  });
});

test("GET rejects oversized batches and handles empty input", async () => {
  const many = Array.from({ length: 101 }, (_, i) => `s${i}`).join(",");
  const res = await GET(new Request(`http://x/api/saved-jobs?slugs=${many}`));
  expect(res.status).toBe(400);
  expect(find).not.toHaveBeenCalled();
  const empty = await GET(new Request("http://x/api/saved-jobs"));
  expect(empty.status).toBe(200);
  expect(await empty.json()).toEqual({ jobs: [] });
});

test("GET returns 500 (not private data) when lookup fails", async () => {
  find.mockRejectedValue(new Error("db down"));
  const res = await GET(new Request("http://x/api/saved-jobs?slugs=a"));
  expect(res.status).toBe(500);
});
