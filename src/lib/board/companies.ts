import { companyStatsFromPool } from "@/lib/read/company-stats";
import type { CompanyDetail, JobListItem } from "@/lib/read/types";
import { BOARD_PREVIEW_SIZE as COMPANY_POOL_THRESHOLD } from "./constants";
import { sortBoard } from "./filter";
import { isPublicCompanySlug } from "./paths";
export const COMPANY_JOBS_PAGE_SIZE = 50;
export function isScalablePool(length: number): boolean {
  return length >= COMPANY_POOL_THRESHOLD;
}
export function parseCompanyPageParam(
  value: string | string[] | undefined
): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const n = Number.parseInt(raw ?? "1", 10);
  return Number.isSafeInteger(n) && n <= 2_147_483_647 && n >= 1 ? n : 1;
}

export interface CompanyPageData {
  company: CompanyDetail;
  jobs: JobListItem[];
  noindex: boolean;
  page: number;

  scalable?: boolean;
  totalJobs: number;
  totalPages: number;
}
export interface CompanyIndexRow {
  count: number;
  logoUrl: string | null;
  name: string;
  slug: string;
}
export interface CompanyDirectoryRowData extends CompanyIndexRow {
  categories?: string[];
  hiringThisWeek: boolean;
  location: string | null;
  remoteFirst: boolean;
}
export interface CompanyDirectoryData {
  emptyPool: boolean;
  rows: CompanyDirectoryRowData[];
  totalRoles: number;
}

export function companiesFromPool(
  cards: readonly JobListItem[]
): CompanyIndexRow[] {
  const bySlug = new Map<string, CompanyIndexRow>();
  for (const card of cards) {
    const slug = card.companySlug;
    if (!slug) {
      continue;
    }
    const e = bySlug.get(slug);
    if (e) {
      e.count += 1;
      continue;
    }
    bySlug.set(slug, {
      count: 1,
      logoUrl: card.companyLogoUrl,
      name: card.companyName,
      slug,
    });
  }
  return [...bySlug.values()].sort(
    (a, b) => a.name.localeCompare(b.name) || a.slug.localeCompare(b.slug)
  );
}

export async function loadCompanyDirectory(): Promise<CompanyDirectoryData> {
  const { loadBoardPool } = await import("./pool");
  const pool = await loadBoardPool();
  if (!isScalablePool(pool.length)) {
    const stats = companyStatsFromPool(pool, Date.now());
    const rows = companiesFromPool(pool).map((r) => {
      const f = stats.get(r.slug);
      return {
        ...r,
        hiringThisWeek: f?.hiringThisWeek ?? false,
        location: f?.location ?? null,
        remoteFirst: f?.remoteFirst ?? false,
        categories: f?.categories,
      };
    });
    return {
      rows,
      totalRoles: rows.reduce((s, r) => s + r.count, 0),
      emptyPool: pool.length === 0,
    };
  }
  const { getCompanyDirectoryFromDb } = await import(
    "@/lib/read/company-directory"
  );
  const rows = await getCompanyDirectoryFromDb();
  return {
    rows,
    totalRoles: rows.reduce((s, r) => s + r.count, 0),
    emptyPool: false,
  };
}

export async function loadCompanyPage(
  slug: string,
  page = 1
): Promise<CompanyPageData | null> {
  if (!isPublicCompanySlug(slug)) {
    return null;
  }
  const [{ getCompanyBySlug }, { loadBoardPool }] = await Promise.all([
    import("@/lib/read"),
    import("./pool"),
  ]);
  const [company, cards] = await Promise.all([
    getCompanyBySlug(slug),
    loadBoardPool(),
  ]);
  if (!company) {
    return null;
  }
  const safePage = Math.max(1, Math.floor(page) || 1);

  if (!isScalablePool(cards.length)) {
    const jobs = sortBoard(
      cards.filter((c) => c.companySlug === slug),
      "newest"
    );
    if (jobs.length === 0) {
      return null;
    }
    const totalPages = Math.ceil(jobs.length / COMPANY_JOBS_PAGE_SIZE);
    if (safePage > totalPages) {
      return null;
    }
    return {
      company,
      jobs: jobs.slice(
        (safePage - 1) * COMPANY_JOBS_PAGE_SIZE,
        safePage * COMPANY_JOBS_PAGE_SIZE
      ),
      noindex: jobs.every((j) => !j.indexable),
      totalJobs: jobs.length,
      page: safePage,
      totalPages,
    };
  }
  const { getCompanyJobsPageFromDb } = await import(
    "@/lib/read/company-directory"
  );
  const {
    items: jobs,
    totalJobs,
    noindex,
  } = await getCompanyJobsPageFromDb(slug, safePage, COMPANY_JOBS_PAGE_SIZE);
  if (!jobs.length) {
    return null;
  }
  return {
    company,
    jobs,
    noindex,
    totalJobs,
    page: safePage,
    totalPages: Math.ceil(totalJobs / COMPANY_JOBS_PAGE_SIZE),
    scalable: true,
  };
}
