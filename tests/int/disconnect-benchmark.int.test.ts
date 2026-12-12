import { existsSync } from "node:fs";

import { sql } from "@payloadcms/db-postgres";
import { describe, expect, test } from "vitest";
import type { BordfeedClient } from "@/lib/bordfeed/client";
import { resetToSample } from "@/lib/bordfeed/connect/service";
import type { BordfeedJob } from "@/lib/bordfeed/job-schema";
import type { Job } from "@/payload-types";

import { exampleDescription } from "../fixtures/board";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

// Opt in with BORDFUL_BENCH=1 so normal test:int runs skip this file
// without touching any database.
const enabled = process.env.BORDFUL_BENCH === "1";
const LOCAL_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);
const BENCH_TIMEOUT_MS = 600_000;

type Payload = Awaited<ReturnType<typeof import("payload").getPayload>>;

interface Executor {
  execute: (query: ReturnType<typeof sql>) => Promise<{ rows: unknown[] }>;
}

function guardDisposableDatabase(): string {
  const databaseUrl = process.env.DATABASE_URL_TEST;
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL_TEST is required for the disconnect benchmark"
    );
  }
  const parsed = new URL(databaseUrl);
  const databaseName = parsed.pathname.slice(1);
  if (!(databaseName.endsWith("_int") || databaseName.endsWith("_test"))) {
    throw new Error("DATABASE_URL_TEST database must end with _int or _test");
  }
  if (!LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error(
      "BORDFUL_BENCH requires a local disposable DATABASE_URL_TEST"
    );
  }
  return databaseUrl;
}

let payloadPromise: Promise<Payload> | undefined;

function benchPayload(): Promise<Payload> {
  payloadPromise ??= (async () => {
    process.env.DATABASE_URL = guardDisposableDatabase();
    const { getPayload } = await import("payload");
    const { default: config } = await import("@payload-config");
    return await getPayload({ config });
  })();
  return payloadPromise;
}

function database(payload: Payload): Executor {
  return (payload.db as unknown as { drizzle: Executor }).drizzle;
}

function sampleJobs(): BordfeedJob[] {
  return Array.from({ length: 3 }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return {
      apply_url: `https://jobs.example.com/sample/${number}/apply`,
      company: {
        domain: "example.com",
        id: "co-example",
        name: "Example Co",
        slug: "example-co",
      },
      description: `Build reliable systems ${number}.`,
      id: `sample${number}`,
      listing_url: `https://jobs.example.com/sample/${number}`,
      posted_date: "2026-01-15T12:00:00.000Z",
      slug: `sample-engineer-${number}`,
      title: `Sample Engineer ${number}`,
      type: "Full-time",
      workplace_type: "Remote",
    };
  });
}

// resetToSample resyncs samples through the injected client and that is
// the only client call it makes here.
function sampleClient(): BordfeedClient {
  return {
    checkJob: () => Promise.resolve({ charged: 0, status: "active" }),
    createFeed: () => Promise.reject(new Error("unused in benchmark")),
    fetchFeedPage: () =>
      Promise.resolve({
        data: [],
        hasMore: false,
        nextCursor: null,
        nextOffset: null,
      }),
    listTemplates: () => Promise.resolve({ data: [], request_id: "req_bench" }),
    previewTemplate: () =>
      Promise.resolve({
        data: sampleJobs(),
        message: "Preview of sample jobs.",
        preview: true as const,
        request_id: "req_bench_preview",
        template: {
          description: "Remote roles in every job category and location",
          filters: { workplace_type: ["Remote"] },
          id: "fully-remote",
          name: "Fully Remote",
        },
      }),
    register: () => Promise.reject(new Error("unused in benchmark")),
    verify: () => Promise.reject(new Error("unused in benchmark")),
  };
}

async function createJob(
  payload: Payload,
  fields: {
    bordfeedJobId?: string;
    origin: "bordfeed" | "manual";
    slug: string;
    title: string;
  }
): Promise<Job> {
  return await payload.create({
    collection: "jobs",
    data: {
      bordfeedJobId: fields.bordfeedJobId,
      companyName: "Example Co",
      description: exampleDescription as NonNullable<Job["description"]>,
      origin: fields.origin,
      slug: fields.slug,
      title: fields.title,
    },
    depth: 0,
    overrideAccess: true,
  });
}

// One Payload-created row proves the fixture shape is valid and the bulk
// insert then clones it with generated_series so 10k rows stay one query.
async function seedImportedJobs(
  payload: Payload,
  count: number
): Promise<number> {
  const started = performance.now();
  const template = await createJob(payload, {
    bordfeedJobId: "bench-imported-template",
    origin: "bordfeed",
    slug: "bench-imported-template",
    title: "Bench imported template",
  });
  if (count > 1) {
    await database(payload).execute(sql`
      insert into "jobs" (
        "title", "slug", "company_id", "company_name", "company_slug",
        "company_logo_id", "company_domain", "description", "apply_url",
        "apply_email", "apply_method", "employment_type", "workplace_type",
        "location_display", "locality", "region", "country_code",
        "remote_region", "salary_min", "salary_max", "salary_currency",
        "salary_min_usd", "salary_max_usd", "seniority", "visa_sponsorship",
        "featured", "published_at", "valid_through", "origin",
        "bordfeed_job_id", "bordfeed_description_hash", "source_listing_url",
        "payment_reference", "summary", "updated_at", "created_at", "_status"
      )
      select
        t."title" || ' ' || n, 'bench-imported-' || n, t."company_id",
        t."company_name", t."company_slug", t."company_logo_id",
        t."company_domain", t."description", t."apply_url", t."apply_email",
        t."apply_method", t."employment_type", t."workplace_type",
        t."location_display", t."locality", t."region", t."country_code",
        t."remote_region", t."salary_min", t."salary_max", t."salary_currency",
        t."salary_min_usd", t."salary_max_usd", t."seniority",
        t."visa_sponsorship", t."featured", t."published_at",
        t."valid_through", 'bordfeed', 'bench-imported-' || n,
        t."bordfeed_description_hash", t."source_listing_url",
        t."payment_reference", t."summary", now(), now(),
        (case when n % 2 = 0 then 'draft' else 'published' end)::enum_jobs_status
      from "jobs" t, generate_series(1, ${count - 1}) n
      where t."id" = ${template.id}
    `);
  }
  console.log(
    `BORDFUL_BENCH seed jobs=${count} ms=${Math.round(performance.now() - started)}`
  );
  return count;
}

async function importedCount(payload: Payload): Promise<number> {
  const result = await database(payload).execute(
    sql`select count(*)::int as "count" from "jobs" where "origin" = 'bordfeed'`
  );
  return (result.rows[0] as { count: number }).count;
}

describe.skipIf(!enabled)("disconnect benchmark", () => {
  test.each([3000, 10_000])(
    "resetToSample deletes %i imported jobs and keeps local jobs",
    async (count) => {
      const payload = await benchPayload();
      await payload.db.migrateFresh({ forceAcceptWarning: true });

      await createJob(payload, {
        origin: "manual",
        slug: "bench-local-one",
        title: "Bench local one",
      });
      await createJob(payload, {
        origin: "manual",
        slug: "bench-local-two",
        title: "Bench local two",
      });
      await createJob(payload, {
        origin: "manual",
        slug: "bench-local-three",
        title: "Bench local three",
      });

      await seedImportedJobs(payload, count);
      expect(await importedCount(payload)).toBe(count);

      const started = performance.now();
      const reset = await resetToSample(payload, {
        client: sampleClient(),
        now: () => new Date("2026-10-23T09:00:00.000Z"),
      });
      const elapsedMs = Math.round(performance.now() - started);
      console.log(`BORDFUL_BENCH resetToSample jobs=${count} ms=${elapsedMs}`);

      expect(elapsedMs).toBeGreaterThan(0);
      expect(reset.state).toBe("sample");
      expect(reset.message).toBe(
        `Disconnected. Deleted ${count} imported jobs. The board shows sample jobs again.`
      );
      expect(await importedCount(payload)).toBe(0);

      const local = await payload.count({
        collection: "jobs",
        overrideAccess: true,
        where: { origin: { equals: "manual" } },
      });
      expect(local.totalDocs).toBe(3);
      const retained = await payload.find({
        collection: "jobs",
        depth: 0,
        limit: 10,
        overrideAccess: true,
        where: { slug: { like: "bench-local-%" } },
      });
      expect(retained.docs.map((job) => job.slug).sort()).toEqual([
        "bench-local-one",
        "bench-local-three",
        "bench-local-two",
      ]);
    },
    BENCH_TIMEOUT_MS
  );
});
