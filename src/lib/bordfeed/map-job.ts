import { createHash } from "node:crypto";
import { bulletLinesToLists } from "@/lib/board/bullet-lists";
import type {
  JobCareerLevel,
  JobEmploymentType,
  JobSeniority,
  JobWorkplaceType,
} from "@/lib/domain/job-vocab";
import { CAREER_LEVELS } from "@/lib/domain/job-vocab";
import { isReservedJobSlug } from "@/lib/domain/reserved-slugs";
import type { LexicalRoot } from "./html-to-lexical";
import { htmlToLexical, textToLexical } from "./html-to-lexical";
import type { BordfeedJob } from "./job-schema";
import type { MappedCompany } from "./map-company";
import { httpUrl, mapBordfeedCompany, slugify } from "./map-company";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;
const CURRENCY = /^[A-Z]{3}$/u;
// The same shape Payload's email field accepts, kept simple.
const EMAIL = /^[^\s@,;:<>"()]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/iu;
const TITLE_MAX = 200;
const MAX_YEAR = 9999;
const COUNTRY = /^[A-Z]{2}$/u;

const EMPLOYMENT: Record<string, JobEmploymentType> = {
  Contract: "contract",
  Contractor: "contract",
  "Full-time": "full-time",
  Internship: "internship",
  "Part-time": "part-time",
  "Per diem": "per-diem",
  Temporary: "temporary",
  Volunteer: "volunteer",
};

const WORKPLACE: Record<string, JobWorkplaceType> = {
  Hybrid: "hybrid",
  "On-site": "onsite",
  Remote: "remote",
};

const SENIORITY: Record<JobCareerLevel, JobSeniority> = {
  "C-Level": "c_level",
  Director: "director",
  Entry: "entry",
  Founder: "c_level",
  Internship: "intern",
  Junior: "entry",
  Lead: "lead",
  Manager: "lead",
  Mid: "mid",
  Senior: "senior",
  VP: "vp",
};

const CAREER_LEVEL_SET = new Set<string>(CAREER_LEVELS);

export interface StringRow {
  value: string;
}

export interface MappedJob {
  applyEmail: string | null;
  applyMethod: string | null;
  applyUrl: string | null;
  bordfeedDescriptionHash: string;
  bordfeedJobId: string;
  careerLevel: JobCareerLevel[];
  categories: StringRow[];
  company: MappedCompany | null;
  countryCode: string | null;
  description: LexicalRoot;
  employmentType: JobEmploymentType | null;
  languages: StringRow[];
  locality: string | null;
  locationDisplay: string | null;
  origin: "bordfeed" | "bordfeed_sample";
  publishedAt: string | null;
  region: string | null;
  remoteRegion: string | null;
  salaryCurrency: string | null;
  salaryMax: number | null;
  salaryMaxUsd: number | null;
  salaryMin: number | null;
  salaryMinUsd: number | null;
  seniority: JobSeniority | null;
  skills: StringRow[];
  slug: string;
  sourceListingUrl: string | null;
  summary: string | null;
  title: string;
  validThrough: string | null;
  visaSponsorship: string | null;
  workplaceType: JobWorkplaceType | null;
}

function trimToNull(value: string | null | undefined): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function numberOrNull(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function salaryOrNull(value: number | null | undefined): number | null {
  const amount = numberOrNull(value);
  return amount !== null && amount >= 0 ? amount : null;
}

function emailOrNull(value: string | null | undefined): string | null {
  const email = trimToNull(value);
  return email && EMAIL.test(email) ? email : null;
}

// Postgres cannot store a NUL character in text.
function withoutNul<T>(value: T): T {
  if (typeof value === "string") {
    return value.replaceAll("\0", "") as T;
  }
  if (Array.isArray(value)) {
    return value.map(withoutNul) as T;
  }
  return value;
}

function cleanJob(job: BordfeedJob): BordfeedJob {
  const entries = Object.entries(job).map(([key, value]) => [
    key,
    withoutNul(value),
  ]);
  const clean = Object.fromEntries(entries) as BordfeedJob;
  if (job.company) {
    clean.company = Object.fromEntries(
      Object.entries(job.company).map(([key, value]) => [
        key,
        withoutNul(value),
      ])
    );
  }
  return clean;
}

function isoOrNull(value: string | null | undefined): string | null {
  const raw = trimToNull(value);
  if (!raw) {
    return null;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  // Postgres cannot read the signed years toISOString writes outside this.
  const year = parsed.getUTCFullYear();
  return year >= 1 && year <= MAX_YEAR ? parsed.toISOString() : null;
}

function rows(values: string[] | null | undefined): StringRow[] {
  if (!values) {
    return [];
  }

  return values
    .filter((value) => value.trim().length > 0)
    .map((value) => ({ value: value.trim() }));
}

function careerLevels(values: string[] | null | undefined): JobCareerLevel[] {
  if (!values) {
    return [];
  }

  const levels: JobCareerLevel[] = [];
  for (const value of values) {
    if (CAREER_LEVEL_SET.has(value)) {
      levels.push(value as JobCareerLevel);
    }
  }

  return levels;
}

function employmentType(
  value: string | null | undefined
): JobEmploymentType | null {
  if (value === null || value === undefined) {
    return null;
  }

  return EMPLOYMENT[value] ?? "other";
}

function countryCode(value: string | null | undefined): string | null {
  const code = trimToNull(value)?.toUpperCase() ?? null;
  return code && COUNTRY.test(code) ? code : null;
}

function currency(value: string | null | undefined): string | null {
  const code = trimToNull(value)?.toUpperCase() ?? null;
  return code && CURRENCY.test(code) ? code : null;
}

function jobSlug(title: string, raw: string | null, id: string): string {
  if (raw && SLUG.test(raw) && !isReservedJobSlug(raw)) {
    return raw;
  }

  const base = slugify(title);
  const suffix = id.slice(0, 8);
  if (base.length === 0) {
    return suffix.length > 0 ? suffix : "job";
  }

  return `${base}-${suffix}`;
}

export function mapBordfeedJob(
  raw: BordfeedJob,
  origin: "bordfeed" | "bordfeed_sample"
): MappedJob {
  const job = cleanJob(raw);
  const title =
    trimToNull(job.title)?.slice(0, TITLE_MAX).trimEnd() ?? "Untitled role";
  const html = job.description_html;
  const missingHtml = html === null || html === undefined;
  const source = missingHtml ? (job.description ?? "") : html;
  const description = bulletLinesToLists(
    missingHtml ? textToLexical(job.description ?? "") : htmlToLexical(html)
  );
  const levels = careerLevels(job.career_level);
  const [firstLevel] = levels;

  return {
    applyEmail: emailOrNull(job.apply_email),
    applyMethod: trimToNull(job.apply_method),
    applyUrl: httpUrl(job.apply_url),
    bordfeedDescriptionHash: createHash("sha256").update(source).digest("hex"),
    bordfeedJobId: job.id,
    careerLevel: levels,
    categories: trimToNull(job.occupational_category)
      ? [{ value: trimToNull(job.occupational_category) as string }]
      : [],
    company: mapBordfeedCompany(job.company),
    countryCode: countryCode(job.workplace_country_code),
    description,
    employmentType: employmentType(job.type),
    languages: rows(job.languages ?? (job.language ? [job.language] : [])),
    locality: trimToNull(job.workplace_city),
    locationDisplay:
      job.locations && job.locations.length > 0
        ? job.locations.join("; ")
        : null,
    origin,
    publishedAt: isoOrNull(job.posted_date) ?? isoOrNull(job.first_visible_at),
    region: trimToNull(job.workplace_region),
    remoteRegion: trimToNull(job.remote_region),
    salaryCurrency: currency(job.salary_currency),
    salaryMax: salaryOrNull(job.salary_max),
    salaryMaxUsd: salaryOrNull(job.salary_max_usd),
    salaryMin: salaryOrNull(job.salary_min),
    salaryMinUsd: salaryOrNull(job.salary_min_usd),
    seniority: firstLevel ? SENIORITY[firstLevel] : null,
    skills: rows(job.skills),
    slug: jobSlug(title, trimToNull(job.slug), job.id),
    sourceListingUrl: httpUrl(job.listing_url),
    summary: trimToNull(job.summary),
    title,
    validThrough: isoOrNull(job.valid_through),
    visaSponsorship: trimToNull(job.visa_sponsorship),
    workplaceType: job.workplace_type
      ? (WORKPLACE[job.workplace_type] ?? null)
      : null,
  };
}
