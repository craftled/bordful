import { existsSync } from "node:fs";

import { afterAll, beforeAll, expect, test } from "vitest";
import { matchTextIndex } from "@/lib/board/text-index";
import { decryptSecret, encryptSecret } from "@/lib/crypto/secret-box";
import { ensureInstallId } from "@/lib/install/install-id";
import { toJobListItem } from "@/lib/read/mappers";
import {
  queryBordfeedConnectionPublic,
  queryCompanies,
  queryCompanyBySlug,
  queryJobBySlug,
  queryJobTextIndex,
  queryPublishedJobs,
  querySiteSettings,
} from "@/lib/read/queries";
import type { Job, User } from "@/payload-types";
import { exampleDescription } from "../fixtures/board";
import { loadBoardFixture } from "../fixtures/load";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const INSTALL_ID = /^[a-f0-9]{64}$/u;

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

const STAFF_PASSWORD = "Example-Passw0rd-123";

let adminUser: User;
let editorUser: User;

beforeAll(async () => {
  await payload.db.migrateFresh({ forceAcceptWarning: true });
  await loadBoardFixture(payload);
  adminUser = await payload.create({
    collection: "users",
    data: {
      email: "admin@example.com",
      password: STAFF_PASSWORD,
      roles: ["admin"],
    },
    depth: 0,
    overrideAccess: true,
  });
  editorUser = await payload.create({
    collection: "users",
    data: {
      email: "editor@example.com",
      password: STAFF_PASSWORD,
      roles: ["editor"],
    },
    depth: 0,
    overrideAccess: true,
  });
  await payload.create({
    collection: "jobs",
    data: {
      _status: "draft",
      companyName: "Example Co",
      description: exampleDescription as NonNullable<Job["description"]>,
      origin: "manual",
      slug: "example-draft-role",
      title: "Example Draft Role",
    },
    depth: 0,
    overrideAccess: true,
  });
  await payload.create({
    collection: "jobs",
    data: {
      _status: "published",
      companyName: "Example Co",
      description: exampleDescription as NonNullable<Job["description"]>,
      origin: "manual",
      publishedAt: "2020-01-01T00:00:00.000Z",
      slug: "example-expired-role",
      title: "Example Expired Role",
      validThrough: "2020-01-01T00:00:00.000Z",
    },
    depth: 0,
    overrideAccess: true,
  });
});

afterAll(async () => {
  await payload.destroy();
});

test("published jobs are the three public rows, newest first", async () => {
  const page = await queryPublishedJobs(payload, { limit: 20, page: 1 });
  expect(page.items.map((job) => job.slug)).toEqual([
    "sample-remote-data-analyst",
    "example-product-designer",
    "example-senior-backend-engineer",
  ]);
  expect(page.totalDocs).toBe(3);
  expect(page.items.map((job) => job.indexable)).toEqual([false, true, true]);
});

test("the narrowed list read maps to the same cards as a full read", async () => {
  const [designer, backend] = (
    await payload.find({
      collection: "jobs",
      depth: 0,
      limit: 2,
      overrideAccess: true,
      sort: "slug",
      where: {
        slug: {
          in: ["example-product-designer", "example-senior-backend-engineer"],
        },
      },
    })
  ).docs;
  if (!(designer && backend)) {
    throw new Error("fixture jobs missing");
  }
  const { default: sharp } = await import("sharp");
  const png = await sharp({
    create: {
      background: "#336699",
      channels: 3,
      height: 8,
      width: 8,
    },
  })
    .png()
    .toBuffer();
  const logo = await payload.create({
    collection: "media",
    data: { alt: "Logo" },
    file: {
      data: png,
      mimetype: "image/png",
      name: "narrow-select-logo.png",
      size: png.length,
    },
    overrideAccess: true,
  });
  await payload.update({
    collection: "jobs",
    data: { companyLogo: logo.id },
    depth: 0,
    id: designer.id,
    overrideAccess: true,
  });
  const companyId =
    typeof backend.company === "object" ? backend.company?.id : backend.company;
  if (companyId) {
    await payload.update({
      collection: "companies",
      // A Bordfeed host, so CSP img-src allows it and the read layer keeps it.
      data: { logoUrl: "https://bordfeed.com/backend-logo.png" },
      depth: 0,
      id: companyId,
      overrideAccess: true,
    });
  }

  const narrowed = await queryPublishedJobs(payload, { limit: 20, page: 1 });
  const full = await payload.find({
    collection: "jobs",
    depth: 1,
    draft: false,
    limit: 20,
    overrideAccess: false,
    sort: ["-publishedAt", "-id"],
  });
  expect(narrowed.items).toEqual(full.docs.map(toJobListItem));
  const bySlug = new Map(narrowed.items.map((item) => [item.slug, item]));
  expect(bySlug.get("example-product-designer")?.companyLogoUrl).toBeTruthy();
  if (companyId) {
    expect(bySlug.get("example-senior-backend-engineer")?.companyLogoUrl).toBe(
      "https://bordfeed.com/backend-logo.png"
    );
  }
});

test("draft and expired jobs are not publicly readable", async () => {
  expect(await queryJobBySlug(payload, "example-draft-role")).toBeNull();
  expect(await queryJobBySlug(payload, "example-expired-role")).toBeNull();
});

test("payment references stay off the public job document", async () => {
  const result = await payload.find({
    collection: "jobs",
    depth: 0,
    overrideAccess: false,
    where: { slug: { equals: "example-product-designer" } },
  });
  expect(result.docs).toHaveLength(1);
  expect(result.docs[0]?.paymentReference).toBeUndefined();
});

test("an editor can feature a sample job and cannot retitle it", async () => {
  const found = await payload.find({
    collection: "jobs",
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: "sample-remote-data-analyst" } },
  });
  expect(found.docs).toHaveLength(1);
  const [sample] = found.docs;
  if (!sample) {
    throw new Error("missing sample job");
  }

  const featured = await payload.update({
    collection: "jobs",
    data: { featured: true },
    depth: 0,
    id: sample.id,
    overrideAccess: false,
    user: editorUser,
  });
  expect(featured.featured).toBe(true);

  const retitled = await payload.update({
    collection: "jobs",
    data: { title: "Changed Sample Title" },
    depth: 0,
    id: sample.id,
    overrideAccess: false,
    user: editorUser,
  });
  expect(retitled.title).toBe("Sample Remote Data Analyst");
});

test("anonymous callers cannot read versions or alert subscribers", async () => {
  await expect(
    payload.findVersions({
      collection: "jobs",
      depth: 0,
      overrideAccess: false,
    })
  ).rejects.toThrow();
  await expect(
    payload.findVersions({
      collection: "jobs",
      depth: 0,
      overrideAccess: false,
      user: editorUser,
    })
  ).rejects.toThrow();
  await expect(
    payload.find({
      collection: "alert-subscribers",
      depth: 0,
      overrideAccess: false,
    })
  ).rejects.toThrow();
});

test("the public bordfeed connection is the sample default", async () => {
  expect(await queryBordfeedConnectionPublic(payload)).toEqual({
    lastSyncAt: null,
    showAttribution: true,
    state: "sample",
    templateId: "fully-remote",
  });
});

test("attribution cannot be hidden and plaintext keys are refused", async () => {
  await expect(
    payload.updateGlobal({
      data: { showAttribution: false },
      depth: 0,
      overrideAccess: true,
      slug: "bordfeed-connection",
    })
  ).rejects.toMatchObject({ name: "ValidationError" });

  await expect(
    payload.updateGlobal({
      data: { apiKeyEncrypted: "plaintext-key" },
      depth: 0,
      overrideAccess: true,
      slug: "bordfeed-connection",
    })
  ).rejects.toMatchObject({ name: "ValidationError" });

  const encrypted = encryptSecret(payload, "bf_test_key_0000");
  await payload.updateGlobal({
    data: { apiKeyEncrypted: encrypted },
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });

  const hidden = await payload.findGlobal({
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
    slug: "bordfeed-connection",
  });
  expect(decryptSecret(payload, String(hidden.apiKeyEncrypted))).toBe(
    "bf_test_key_0000"
  );

  const publicDoc = await payload.findGlobal({
    depth: 0,
    overrideAccess: false,
    slug: "bordfeed-connection",
  });
  expect(publicDoc).not.toHaveProperty("apiKeyEncrypted");

  await payload.updateGlobal({
    data: { previousState: "sample", state: "connected" },
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });
  await payload.updateGlobal({
    data: { showAttribution: false },
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });

  const connected = await payload.findGlobal({
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });
  expect(connected.state).toBe("connected");
  expect(connected.showAttribution).toBe(false);

  await payload.updateGlobal({
    data: {
      lastError: { message: "example sync failure" },
      previousState: "connected",
      state: "error",
    },
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });

  const errored = await payload.findGlobal({
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });
  expect(errored.state).toBe("error");
  expect(errored.previousState).toBe("connected");
  expect(errored.showAttribution).toBe(false);
});

test("an admin cannot write bordfeed connection machine fields", async () => {
  await payload.updateGlobal({
    data: { showAttribution: true, state: "sample" },
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });

  await payload.updateGlobal({
    data: { state: "connected" },
    depth: 0,
    overrideAccess: false,
    slug: "bordfeed-connection",
    user: adminUser,
  });

  const doc = await payload.findGlobal({
    depth: 0,
    overrideAccess: true,
    slug: "bordfeed-connection",
  });
  expect(doc.state).toBe("sample");
});

test("ensureInstallId is stable", async () => {
  const first = await ensureInstallId(payload);
  const second = await ensureInstallId(payload);
  expect(first).toMatch(INSTALL_ID);
  expect(second).toBe(first);
});

test("an editor cannot write bordfeed identity fields on manual rows", async () => {
  const jobs = await payload.find({
    collection: "jobs",
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: "example-senior-backend-engineer" } },
  });
  const [job] = jobs.docs;
  if (!job) {
    throw new Error("missing manual job");
  }

  await payload.update({
    collection: "jobs",
    data: {
      applyUrl: "https://example.com/apply",
      bordfeedDescriptionHash: "h2",
      bordfeedJobId: "22222222-2222-4222-8222-222222222222",
    },
    depth: 0,
    id: job.id,
    overrideAccess: false,
    user: editorUser,
  });

  const storedJob = await payload.findByID({
    collection: "jobs",
    depth: 0,
    id: job.id,
    overrideAccess: true,
    showHiddenFields: true,
  });
  expect(storedJob.bordfeedJobId).toBeNull();
  expect(storedJob.bordfeedDescriptionHash).toBeNull();

  const companies = await payload.find({
    collection: "companies",
    depth: 0,
    limit: 1,
    overrideAccess: true,
    where: { slug: { equals: "example-co" } },
  });
  const [company] = companies.docs;
  if (!company) {
    throw new Error("missing manual company");
  }

  await payload.update({
    collection: "companies",
    data: { bordfeedCompanyId: "33333333-3333-4333-8333-333333333333" },
    depth: 0,
    id: company.id,
    overrideAccess: false,
    user: editorUser,
  });

  const storedCompany = await payload.findByID({
    collection: "companies",
    depth: 0,
    id: company.id,
    overrideAccess: true,
  });
  expect(storedCompany.bordfeedCompanyId).toBeNull();
});

test("site settings and companies use the public defaults", async () => {
  const settings = await querySiteSettings(payload);
  expect(settings.postJob).toEqual({
    durationDays: 30,
    enabled: false,
    paymentLinkUrl: "",
    freeListingUrl: null,
    priceLabel: "",
  });
  expect(settings.alerts.defaultFrequency).toBe("weekly");

  const companies = await queryCompanies(payload, { limit: 20, page: 1 });
  expect(companies.items.map((company) => company.name).sort()).toEqual([
    "Acme Example Ltd",
    "Example Co",
  ]);
  expect((await queryCompanyBySlug(payload, "example-co"))?.domain).toBe(
    "example.com"
  );
});

test("text search finds published jobs by summary or skill, never drafts", async () => {
  const [designer] = (
    await payload.find({
      collection: "jobs",
      depth: 0,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: "example-product-designer" } },
    })
  ).docs;
  const [draft] = (
    await payload.find({
      collection: "jobs",
      depth: 0,
      draft: true,
      limit: 1,
      overrideAccess: true,
      where: { slug: { equals: "example-draft-role" } },
    })
  ).docs;
  if (!(designer && draft)) {
    throw new Error("fixture jobs missing");
  }
  await payload.update({
    collection: "jobs",
    data: {
      skills: [{ value: "Prototyping" }],
      summary: "Shape the hiring flow with research and Paper prototypes.",
    },
    depth: 0,
    id: designer.id,
    overrideAccess: true,
  });
  await payload.update({
    collection: "jobs",
    data: { skills: [{ value: "Prototyping" }], summary: "Hiring flow." },
    depth: 0,
    draft: true,
    id: draft.id,
    overrideAccess: true,
  });

  const index = await queryJobTextIndex(payload, { limit: 100 });
  const ids = (q: string) => matchTextIndex(index, q);
  expect(ids("hiring flow")).toEqual([String(designer.id)]);
  expect(ids("prototyping")).toEqual([String(designer.id)]);
  expect(ids("PROTOTYP")).toEqual([String(designer.id)]);
  expect(ids("kubernetes")).toEqual([]);
});

test("the job text index matches %, _ and \\ literally", async () => {
  const bySlug = async (slug: string) => {
    const [job] = (
      await payload.find({
        collection: "jobs",
        depth: 0,
        limit: 1,
        overrideAccess: true,
        where: { slug: { equals: slug } },
      })
    ).docs;
    if (!job) {
      throw new Error(`fixture job ${slug} missing`);
    }
    return job;
  };
  const backend = await bySlug("example-senior-backend-engineer");
  const analyst = await bySlug("sample-remote-data-analyst");
  await payload.update({
    collection: "jobs",
    data: {
      skills: [{ value: "a_b" }],
      summary: "Equity of 0.5% for early hires.",
    },
    depth: 0,
    id: backend.id,
    overrideAccess: true,
  });
  await payload.update({
    collection: "jobs",
    data: {
      skills: [{ value: "axb" }],
      summary: String.raw`Reads files under C:\data every night.`,
    },
    depth: 0,
    id: analyst.id,
    overrideAccess: true,
  });

  const index = await queryJobTextIndex(payload, { limit: 100 });
  const ids = (q: string) => matchTextIndex(index, q);
  expect(ids("%")).toEqual([String(backend.id)]);
  expect(ids("_")).toEqual([String(backend.id)]);
  expect(ids("a_b")).toEqual([String(backend.id)]);
  expect(ids("\\")).toEqual([String(analyst.id)]);
  expect(ids(String.raw`C:\data`)).toEqual([String(analyst.id)]);
});

test("staff can draft incomplete jobs and publish two roles with one new company", async () => {
  const auth = {
    collection: "jobs",
    overrideAccess: false,
    user: editorUser,
    depth: 0,
  } as const;
  const data = {
    companyName: "Orchard",
    title: "Orchard designer",
    slug: "orchard-designer",
    origin: "manual",
  } as const;
  const draft = await payload.create({
    ...auth,
    data: { ...data, _status: "draft" },
    draft: true,
  });
  await expect(
    payload.update({ ...auth, id: draft.id, data: { _status: "published" } })
  ).rejects.toMatchObject({
    data: {
      errors: expect.arrayContaining([
        expect.objectContaining({ path: "description" }),
        expect.objectContaining({ path: "applyUrl" }),
      ]),
    },
  });
  const complete = {
    ...data,
    _status: "published",
    applyEmail: "jobs@example.com",
    description: exampleDescription as NonNullable<Job["description"]>,
  } as const;
  const [first, second] = await Promise.all([
    payload.update({ ...auth, id: draft.id, data: complete }),
    payload.create({
      ...auth,
      data: { ...complete, slug: "orchard-editor", title: "Orchard editor" },
    }),
  ]);
  expect(first.companySlug).toBe("orchard");
  expect(second.company).toBe(first.company);
  expect(first.company).toBeTruthy();
});
