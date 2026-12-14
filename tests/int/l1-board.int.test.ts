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
      sql`update jobs set salary_min=120000,salary_currency='USD' where slug='scale-2'`
    );
    await rows(
      sql`update jobs set salary_max=150000,salary_currency='EUR' where slug='scale-3'`
    );
    await rows(
      sql`update jobs set salary_min=300000,salary_currency='USD',salary_max_usd=40000 where slug='scale-4'`
    );
    const paid = await searchBoard({
      ...base,
      q: "role",
      salary: ["$100K - $200K"],
      sort: "salary",
    });
    expect(paid.docs.map((d) => d.slug)).toEqual(["scale-3", "scale-2"]);
    const bands = (await boardSummary()).facets.salary;
    expect(bands[2]?.count).toBe((before.facets.salary[2]?.count ?? 0) + 2);
    expect(bands[0]?.count).toBe((before.facets.salary[0]?.count ?? 0) + 1);
    await rows(sql`update jobs set published_at=null where slug='scale-5'`);
    const oldest = { ...base, sort: "oldest" as const };
    const penultimate = await searchBoard({ ...oldest, page: 51 });
    expect(penultimate.nextCursor).toBeTruthy();
    const last = await searchBoard(
      { ...oldest, page: 52 },
      undefined,
      penultimate.nextCursor
    );
    expect(last.docs.at(-1)?.slug).toBe("scale-5");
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

test("browse counts and pages track repeated labels, company grouping, currency, expiry and removals", async () => {
  const { sql } = await import("@payloadcms/db-postgres");
  const { rows } = await import("@/lib/read/board-db");
  const { getBrowseGroups, browsePage } = await import("@/lib/read/browse");
  const find = async (slug: string) =>
    (await getBrowseGroups()).find((g) => g.slug === slug);
  await rows(sql`insert into jobs (title,slug,company_name,company_slug,origin,published_at,_status,salary_min,salary_currency)
 select 'Role '||i,'browse-test-'||i,'Acme','acme','manual',now()+interval '1 day','published',25000,'USD' from generate_series(1,4) i`);
  try {
    await rows(
      sql`insert into jobs_skills (_order,_parent_id,value) select i,j.id,(array['Café+','Café+','café+'])[i] from jobs j cross join generate_series(1,3)i where j.slug like 'browse-test-%'`
    );
    await rows(
      sql`insert into jobs_categories (_order,_parent_id,value) select 1,id,'Unique Demo' from jobs where slug like 'browse-test-%'`
    );
    const skill = await find("café-plus");
    const hiring = await find("unique-demo");
    const salary = await find("under-50k");
    if (!(skill && hiring && salary)) {
      throw new Error("Missing browse group");
    }
    expect(skill.count).toBe(4);
    expect((await browsePage(skill, 2, 2))?.jobs.map((j) => j.slug)).toEqual([
      "browse-test-2",
      "browse-test-1",
    ]);
    expect(await browsePage(skill, 3, 2)).toBeNull();
    expect((await browsePage(hiring, 1, 2))?.companies).toMatchObject([
      { slug: "acme", count: 4 },
    ]);
    expect((await browsePage(salary, 1, 2))?.jobs[0]?.slug).toBe(
      "browse-test-4"
    );
    await rows(
      sql`update jobs set valid_through=now()-interval '1 hour' where slug='browse-test-1'`
    );
    await rows(
      sql`update jobs set origin='bordfeed_sample' where slug='browse-test-2'`
    );
    await rows(sql`update jobs set _status='draft' where slug='browse-test-3'`);
    expect(await find("café-plus")).toMatchObject({
      count: 1,
      indexable: false,
    });
    await rows(
      sql`delete from jobs_skills where _parent_id=(select id from jobs where slug='browse-test-4') and _order<>1`
    );
    expect((await find("café-plus"))?.count).toBe(1);
  } finally {
    await rows(sql`delete from jobs where slug like 'browse-test-%'`);
  }
  expect(await find("café-plus")).toBeUndefined();
  expect(await find("unique-demo")).toBeUndefined();
});
