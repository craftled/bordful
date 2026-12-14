import type { Payload } from "payload";

import {
  toBordfeedConnectionPublic,
  toCompanyDetail,
  toCompanySummary,
  toJobDetail,
  toJobListItem,
  toSiteSettingsView,
} from "./mappers";
import type {
  BordfeedConnectionPublic,
  CompanyDetail,
  CompanySummary,
  JobDetail,
  JobListItem,
  Paginated,
  SiteSettingsView,
} from "./types";

function paginate<T>(
  page: number,
  result: {
    docs: unknown[];
    page?: number;
    totalDocs: number;
    totalPages: number;
  },
  map: (doc: unknown) => T
): Paginated<T> {
  return {
    items: result.docs.map((doc) => map(doc)),
    page: result.page ?? page,
    totalDocs: result.totalDocs,
    totalPages: result.totalPages,
  };
}

// The fields toJobListItem reads. The board loads a bounded preview, so
// leaving out the description, summary and the rest of the company keeps
// each read (and Postgres network transfer) small.
export const JOB_LIST_SELECT = {
  applyEmail: true,
  applyUrl: true,
  careerLevel: true,
  categories: true,
  company: true,
  companyDomain: true,
  companyLogo: true,
  companyName: true,
  companySlug: true,
  countryCode: true,
  createdAt: true,
  employmentType: true,
  featured: true,
  languages: true,
  locationDisplay: true,
  origin: true,
  publishedAt: true,
  remoteRegion: true,
  salaryCurrency: true,
  salaryMax: true,
  salaryMaxUsd: true,
  salaryMin: true,
  salaryMinUsd: true,
  seniority: true,
  slug: true,
  title: true,
  validThrough: true,
  visaSponsorship: true,
  workplaceType: true,
} as const;

export const JOB_LIST_POPULATE = {
  companies: { domain: true, logoUrl: true, website: true },
  media: { filename: true, url: true, variants: true },
} as const;

export async function queryPublishedJobs(
  payload: Payload,
  input: { page: number; limit: number; preview?: boolean }
): Promise<Paginated<JobListItem>> {
  const result = await payload.find({
    collection: "jobs",
    depth: 1,
    draft: false,
    limit: input.limit,
    overrideAccess: false,
    page: input.page,
    pagination: !input.preview,
    populate: JOB_LIST_POPULATE,
    select: JOB_LIST_SELECT,
    sort: ["-publishedAt", "-id"],
  });

  return paginate(input.page, result, toJobListItem);
}

export interface JobTextEntry {
  id: string;
  // Summary and skills, lowercased, one per line.
  text: string;
}

// Cards omit summary and skills to keep the saved page small. Search checks
// these fields on the server using an index shared across search terms.
export async function queryJobTextIndex(
  payload: Payload,
  input: { limit: number }
): Promise<JobTextEntry[]> {
  const result = await payload.find({
    collection: "jobs",
    depth: 0,
    draft: false,
    limit: input.limit,
    overrideAccess: false,
    pagination: false,
    select: { skills: true, summary: true },
    sort: ["-publishedAt", "-id"],
  });

  return result.docs.map((doc) => {
    const parts = [
      doc.summary ?? "",
      ...(doc.skills ?? []).map((skill) => skill.value ?? ""),
    ];
    return {
      id: String(doc.id),
      text: parts
        .filter((part) => part.length > 0)
        .join("\n")
        .toLowerCase(),
    };
  });
}

export async function queryJobBySlug(
  payload: Payload,
  slug: string
): Promise<JobDetail | null> {
  const result = await payload.find({
    collection: "jobs",
    depth: 1,
    draft: false,
    limit: 1,
    overrideAccess: false,
    where: { slug: { equals: slug } },
  });
  const [doc] = result.docs;

  return doc ? toJobDetail(doc) : null;
}

export async function queryCompanies(
  payload: Payload,
  input: { page: number; limit: number }
): Promise<Paginated<CompanySummary>> {
  const result = await payload.find({
    collection: "companies",
    depth: 1,
    draft: false,
    limit: input.limit,
    overrideAccess: false,
    page: input.page,
  });

  return paginate(input.page, result, toCompanySummary);
}

export async function queryCompanyBySlug(
  payload: Payload,
  slug: string
): Promise<CompanyDetail | null> {
  const result = await payload.find({
    collection: "companies",
    depth: 1,
    draft: false,
    limit: 1,
    overrideAccess: false,
    where: { slug: { equals: slug } },
  });
  const [doc] = result.docs;

  return doc ? toCompanyDetail(doc) : null;
}

export async function querySiteSettings(
  payload: Payload
): Promise<SiteSettingsView> {
  const doc = await payload.findGlobal({
    depth: 1,
    overrideAccess: false,
    slug: "site-settings",
  });

  return toSiteSettingsView(doc);
}

export async function queryBordfeedConnectionPublic(
  payload: Payload
): Promise<BordfeedConnectionPublic> {
  const [doc, bordfeedJobs] = await Promise.all([
    payload.findGlobal({
      depth: 0,
      overrideAccess: false,
      slug: "bordfeed-connection",
    }),
    // One visible Bordfeed (sample or connected import) job is enough to
    // credit; limit 1 keeps the manual-only check cheap.
    payload.find({
      collection: "jobs",
      depth: 0,
      draft: false,
      limit: 1,
      overrideAccess: false,
      pagination: false,
      select: { origin: true },
      where: { origin: { in: ["bordfeed", "bordfeed_sample"] } },
    }),
  ]);

  return toBordfeedConnectionPublic(doc, {
    hasBordfeedJobs: bordfeedJobs.totalDocs > 0,
  });
}
