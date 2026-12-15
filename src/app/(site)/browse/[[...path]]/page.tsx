import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AppLink as Link } from "@/components/app-link";
import { renderPagination } from "@/components/board/board-pagination";
import { BoardShell } from "@/components/board/board-shell";
import { discoveryPath, discoveryTitles } from "@/lib/board/discovery";
import {
  buildCompanyPath,
  buildJobPath,
  parsePathPage,
} from "@/lib/board/paths";
import { boardMarkdownAlternate } from "@/lib/docs/markdown-alternate";
import { getSiteSettings } from "@/lib/read";
import type { BrowseGroup } from "@/lib/read/browse";
import { browsePage, getBrowseGroups } from "@/lib/read/browse";

interface Props {
  params: Promise<{ path?: string[] }>;
}

function groupPath(group: BrowseGroup, page: number) {
  const base = discoveryPath(group);
  return page === 1 ? base : `${base}/page/${page}`;
}

const GROUPS_PER_KIND = 100;
function directoryHref(page: number) {
  return page === 1 ? "/browse" : `/browse/page/${page}`;
}

function directory(groups: BrowseGroup[], page: number) {
  const start = (page - 1) * GROUPS_PER_KIND;
  let totalPages = 1;
  const visible = Object.keys(discoveryTitles).flatMap((kind) => {
    const entries = groups.filter((g) => g.kind === kind);
    totalPages = Math.max(
      totalPages,
      Math.ceil(entries.length / GROUPS_PER_KIND)
    );
    return entries.slice(start, start + GROUPS_PER_KIND);
  });
  if (page > totalPages) {
    notFound();
  }
  return {
    groups: visible,
    results: null,
    pagination: { page, totalPages, hrefOf: directoryHref },
    title: page === 1 ? "Browse jobs" : `Browse jobs – Page ${page}`,
    canonical: directoryHref(page),
    indexable: visible.some((g) => g.indexable),
  };
}

async function findGroup(kind: string, slug: string) {
  // Catch-all params can carry encoded segments on a production server.
  let decoded: string;
  try {
    decoded = decodeURIComponent(slug);
  } catch {
    notFound();
  }
  if (!decoded || decoded.includes("\0")) {
    notFound();
  }
  const groups = await getBrowseGroups(kind, decoded);
  return groups.find(
    (g) =>
      g.kind === kind &&
      (g.slug === slug || encodeURIComponent(g.slug) === slug)
  );
}

const resolvePage = cache(async (params: Props["params"]) => {
  const { path = [] } = await params;
  if (!path[0]) {
    return directory(await getBrowseGroups(), 1);
  }
  if (path[0] === "page") {
    const current = parsePathPage(path[1] ?? "");
    if (path.length !== 2 || !current || current === 1) {
      notFound();
    }
    return directory(await getBrowseGroups(), current);
  }
  const group = await findGroup(path[0], path[1] ?? "");
  const paginated = path.length === 4 && path[2] === "page";
  if (path.length !== 2 && !paginated) {
    notFound();
  }
  const page = paginated ? parsePathPage(path[3] ?? "") : 1;
  if (!(group && page) || (page === 1 && path.length !== 2)) {
    notFound();
  }
  const { board } = await getSiteSettings();
  const result = await browsePage(group, page, board.jobsPerPage);
  if (!result) {
    notFound();
  }
  const totalPages = Math.ceil(result.total / board.jobsPerPage);
  if (page > totalPages) {
    notFound();
  }
  const title =
    group.kind === "hiring"
      ? `Companies hiring for ${group.label} roles`
      : `${group.label} jobs`;
  return {
    results: {
      hrefOf: groupPath.bind(null, group),
      group,
      companies: result.companies,
      jobs: result.jobs,
      page,
      totalPages,
    },
    groups: [],
    pagination: null,
    title: page === 1 ? title : `${title} – Page ${page}`,
    canonical: groupPath(group, page),
    indexable: group.indexable,
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, canonical, indexable } = await resolvePage(params);
  return {
    title,
    alternates: {
      canonical,
      types:
        canonical === "/browse" ? boardMarkdownAlternate("/browse") : undefined,
    },
    robots: { index: indexable, follow: true },
  };
}

const row =
  "flex items-center justify-between gap-4 border-b border-line py-3 text-sm hover:underline";
function Directory({ groups }: { groups: BrowseGroup[] }) {
  if (!groups.length) {
    return <p>There are no jobs to browse by skill, salary or role yet.</p>;
  }
  return (
    <div className="grid items-start gap-8 md:grid-cols-3">
      {Object.entries(discoveryTitles).map(([kind, title]) => {
        const entries = groups.filter((g) => g.kind === kind);
        if (!entries.length) {
          return null;
        }
        return (
          <section key={kind}>
            <h2 className="font-medium">{title}</h2>
            <ul>
              {entries.map((g) => (
                <li key={g.slug}>
                  <Link className={row} href={discoveryPath(g)}>
                    <span className="wrap-anywhere">{g.label}</span>
                    <span className="text-muted-foreground tabular-nums">
                      {g.count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

type PageResults = NonNullable<
  Awaited<ReturnType<typeof resolvePage>>["results"]
>;

function Results({ group, companies, jobs }: PageResults) {
  if (companies) {
    return (
      <ul>
        {companies.map((company) => (
          <li key={company.slug}>
            <Link className={row} href={buildCompanyPath(company.slug)}>
              {company.name}
              <span>
                {company.count} {company.count === 1 ? "opening" : "openings"}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <>
      {group.kind === "salary" && (
        <p className="text-muted-foreground text-sm">
          Salary bands use the midpoint of each posted range in USD, or the one
          amount provided.
        </p>
      )}
      <ul>
        {jobs.map((job) => (
          <li key={job.id}>
            <Link className={row} href={buildJobPath(job.slug)}>
              <span className="font-medium">{job.title}</span>
              <span className="text-muted-foreground">{job.companyName}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default async function BrowsePage({ params }: Props) {
  const { results, groups, title, pagination } = await resolvePage(params);
  return (
    <BoardShell fullBleed>
      <article className="mx-auto w-full max-w-[1104px] space-y-6 px-4 py-8">
        {results ? (
          <Link
            className="text-muted-foreground text-sm hover:underline"
            href="/browse"
          >
            Browse all groups
          </Link>
        ) : null}
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        {results ? (
          <>
            <Results {...results} />
            {renderPagination(results)}
          </>
        ) : (
          <>
            <Directory groups={groups} />
            {pagination ? renderPagination(pagination) : null}
          </>
        )}
      </article>
    </BoardShell>
  );
}
