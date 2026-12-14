import { existsSync } from "node:fs";

import { beforeAll, expect, test, vi } from "vitest";
import { parseBoardQuery } from "@/lib/board/query";
import { countTaxonomy } from "@/lib/board/taxonomy";
import { buildBoardView } from "@/lib/board/view";
import { queryPublishedJobs } from "@/lib/read/queries";
import { loadBoardFixture } from "../fixtures/load";

vi.mock("@/lib/read/cache", () => ({
  cachedRead: (load: () => Promise<unknown>) => load(),
}));
if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const databaseUrl = process.env.DATABASE_URL_TEST;
if (!databaseUrl) {
  throw new Error("DATABASE_URL_TEST is required for test:int");
}

const databaseName = new URL(databaseUrl).pathname.replace(/^\//u, "");
if (!(databaseName.endsWith("_int") || databaseName.endsWith("_test"))) {
  throw new Error(
    `DATABASE_URL_TEST database must end with _int or _test (${databaseName})`
  );
}

process.env.DATABASE_URL = databaseUrl;

const { getPayload } = await import("payload");
const { default: config } = await import("@payload-config");

const payload = await getPayload({ config });

beforeAll(async () => {
  await payload.db.migrateFresh({ forceAcceptWarning: true });
  await loadBoardFixture(payload);
});

test("published jobs feed the board view and taxonomy counts", async () => {
  const listed = await queryPublishedJobs(payload, { limit: 1000, page: 1 });
  const view = buildBoardView(
    listed.items,
    parseBoardQuery(new URLSearchParams(""), { defaultPerPage: 20 })
  );
  const types = Object.fromEntries(
    countTaxonomy(listed.items).types.map((facet) => [facet.slug, facet.count])
  );

  expect(view.docs.map((card) => card.slug)).toEqual([
    "sample-remote-data-analyst",
    "example-product-designer",
    "example-senior-backend-engineer",
  ]);
  expect(types).toEqual({ contract: 1, "full-time": 1 });
});

test("full board search, facets and cursor pages include jobs beyond the first thousand", async () => {
  const { sql } = await import("@payloadcms/db-postgres");
  const { rows } = await import("@/lib/read/board-db");
  const { boardSummary } = await import("@/lib/read/board-summary");
  const { searchBoard } = await import("@/lib/read/board-search");
  const { getCompanyDirectoryFromDb } = await import(
    "@/lib/read/company-directory"
  );
  const base = parseBoardQuery(new URLSearchParams(), { defaultPerPage: 20 });
  const before = await boardSummary();
  expect(before.total).toBe(3);
  expect(before.taxonomy.languages).toContainEqual(
    expect.objectContaining({ slug: "en", count: 1 })
  );
  expect((await getCompanyDirectoryFromDb()).length).toBeGreaterThan(0);
  await rows(sql`insert into jobs (title,slug,company_name,origin,summary,published_at,_status)
 select 'Role '||i,'scale-'||i,'Demo','manual',case when i=1 then 'rare_100%token' else 'rareA100Btoken' end, now()+interval '1 day','published' from generate_series(1,1020) i`);
  try {
    await rows(
      sql`insert into jobs_skills (_order,_parent_id,value) select 1,id,'ObscureSkill' from jobs where slug='scale-999'`
    );
    await rows(
      sql`insert into jobs_categories (_order,_parent_id,value) select 1,id,'Engineering' from jobs where slug='scale-999'`
    );
    expect(
      (
        await searchBoard({
          ...base,
          q: "obscureskill",
          categories: ["engineering"],
        })
      ).docs.map((d) => d.slug)
    ).toEqual(["scale-999"]);
    expect(
      (
        await searchBoard({
          ...base,
          q: "obscureskill",
          categories: ["marketing"],
        })
      ).docs
    ).toHaveLength(0);
    expect(
      (await searchBoard({ ...base, page: 52 })).docs.map((d) => d.slug)
    ).toEqual([
      "sample-remote-data-analyst",
      "example-product-designer",
      "example-senior-backend-engineer",
    ]);
    const view = await searchBoard(base);
    expect(view.total).toBe(1023);
    expect(view.nextCursor).toBeTruthy();
    const next = await searchBoard(
      { ...base, page: 2 },
      undefined,
      view.nextCursor
    );
    expect(next.docs.map((d) => d.id)).toEqual(
      (await searchBoard({ ...base, page: 2 })).docs.map((d) => d.id)
    );
    expect((await searchBoard({ ...base, page: 51 })).docs).toHaveLength(20);
    expect(
      (await searchBoard({ ...base, q: "rare_100%token" })).docs.map(
        (d) => d.slug
      )
    ).toEqual(["scale-1"]);
    expect((await searchBoard({ ...base, q: "backend" })).docs[0]?.slug).toBe(
      "example-senior-backend-engineer"
    );
    expect(
      (await searchBoard(base, { kind: "language", value: "en" })).docs[0]?.slug
    ).toBe("example-senior-backend-engineer");
    await rows(
      sql`update jobs set valid_through=now()-interval '1 day' where slug='scale-1'`
    );
    expect((await boardSummary()).total).toBe(1022);
    expect(
      (await searchBoard({ ...base, q: "rare_100%token" })).docs
    ).toHaveLength(0);
  } finally {
    await rows(sql`delete from jobs where slug like 'scale-%'`);
  }
  expect(await boardSummary()).toEqual(before);
});
