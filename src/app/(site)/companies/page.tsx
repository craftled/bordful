import type { Metadata } from "next";

import { BoardShell } from "@/components/board/board-shell";
import type { CompanyDirectoryRow } from "@/components/board/company-directory";
import { CompanyDirectory } from "@/components/board/company-directory";
import { Crumbs, PageFrame, PageTitle } from "@/components/board/taxonomy-hub";
import { loadCompanyDirectory } from "@/lib/board/companies";
import { boardMarkdownAlternate } from "@/lib/docs/markdown-alternate";

export function generateMetadata(): Metadata {
  return {
    alternates: {
      canonical: "/companies",
      types: boardMarkdownAlternate("/companies"),
    },
    title: "Companies",
  };
}

export default async function CompaniesPage() {
  const {
    rows: dirRows,
    totalRoles: roles,
    emptyPool,
  } = await loadCompanyDirectory();
  const rows: CompanyDirectoryRow[] = dirRows.map((r) => ({
    count: r.count,
    hiringThisWeek: r.hiringThisWeek,
    location: r.location,
    logoUrl: r.logoUrl,
    name: r.name,
    remoteFirst: r.remoteFirst,
    slug: r.slug,
  }));
  const title = "Companies hiring";
  const poolLength = emptyPool ? 0 : 1;
  const subtitle = `${rows.length} ${rows.length === 1 ? "company" : "companies"}, ${roles} open ${roles === 1 ? "role" : "roles"}.`;

  return (
    <BoardShell fullBleed>
      <PageFrame>
        {/* Paper sets these crumbs on a 16px line; the shared Crumbs use 19px. */}
        <div className="md:[&>nav]:leading-4">
          <Crumbs
            items={[{ href: "/jobs", label: "Jobs" }, { label: "Companies" }]}
          />
        </div>
        {rows.length > 0 ? (
          <CompanyDirectory rows={rows} subtitle={subtitle} title={title} />
        ) : (
          <>
            <PageTitle subtitle={subtitle}>{title}</PageTitle>
            <p className="text-muted-foreground">
              {poolLength
                ? "No company profiles are linked to the open jobs yet."
                : "No companies with open jobs."}
            </p>
          </>
        )}
      </PageFrame>
    </BoardShell>
  );
}
