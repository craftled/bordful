import { expect, test, vi } from "vitest";

import { querySitemapJobs } from "./queries";

interface Row {
  id: number;
  skills: { value: string }[];
  slug: string;
  title: string;
}

function makeRows(count: number): Row[] {
  return Array.from({ length: count }, (_, i) => ({
    id: count - i,
    slug: `job-${count - i}`,
    title: `Job ${count - i}`,
    skills: [{ value: "ts" }],
  }));
}

function mockPayload(rows: Row[]) {
  const calls: Record<string, unknown>[] = [];
  const find = vi.fn(
    (args: {
      limit: number;
      page?: number;
      sort?: string[];
      [key: string]: unknown;
    }) => {
      calls.push(args);
      const page = args.page ?? 1;
      const start = (page - 1) * args.limit;
      const docs = rows.slice(start, start + args.limit);
      return Promise.resolve({
        docs,
        hasNextPage: start + docs.length < rows.length,
        page,
        totalDocs: rows.length,
        totalPages: Math.ceil(rows.length / args.limit),
      });
    }
  );
  return { calls, payload: { find } as never };
}

test("sitemap query drains every page past 5000 without truncation", async () => {
  const rows = makeRows(5301);
  const { calls, payload } = mockPayload(rows);

  const jobs = await querySitemapJobs(payload);

  expect(jobs).toHaveLength(5301);
  expect(jobs.map((j) => j.slug)).toEqual(rows.map((r) => r.slug));
  expect(jobs[0]?.skills).toEqual(["ts"]);
  // Pages requested sequentially from 1, each bounded, stable public sort.
  expect(calls.map((c) => c.page)).toEqual(
    Array.from({ length: calls.length }, (_, i) => i + 1)
  );
  expect(calls.length).toBeGreaterThan(1);
  for (const call of calls) {
    expect(call.collection).toBe("jobs");
    expect(call.draft).toBe(false);
    expect(call.overrideAccess).toBe(false);
    expect(call.sort).toEqual(["-publishedAt", "-id"]);
    expect(call.where).toEqual({
      origin: { not_equals: "bordfeed_sample" },
    });
    expect(typeof call.limit).toBe("number");
    expect(call.limit as number).toBeLessThanOrEqual(500);
  }
});
