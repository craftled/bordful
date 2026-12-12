import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AppLink as Link } from "@/components/app-link";
import { renderPagination } from "@/components/board/board-pagination";
import { BoardShell } from "@/components/board/board-shell";
import type { DiscoveryGroup } from "@/lib/board/discovery";
import {
  discoveryGroups,
  discoveryPath,
  discoveryTitles,
} from "@/lib/board/discovery";
import {
  buildCompanyPath,
  buildJobPath,
  parsePathPage,
} from "@/lib/board/paths";
import { boardMarkdownAlternate } from "@/lib/docs/markdown-alternate";
import { getSiteSettings } from "@/lib/read";
import { getSitemapJobs } from "@/lib/seo/queries";

interface Props {
  params: Promise<{ path?: string[] }>;
}
const loadGroups = cache(async () => discoveryGroups(await getSitemapJobs()));

function companiesFor(group: DiscoveryGroup) {
  const companies = new Map<string, { name: string; count: number }>();
  for (const job of group.jobs) {
    if (!job.companySlug) {
      continue;
    }
    const previous = companies.get(job.companySlug);
    companies.set(job.companySlug, {
      name: job.companyName,
      count: (previous?.count ?? 0) + 1,
    });
  }
  return [...companies];
}

function groupPath(group: DiscoveryGroup, page: number) {
  const base = discoveryPath(group);
  return page === 1 ? base : `${base}/page/${page}`;
}

const resolvePage = cache(async (params: Props["params"]) => {
  const { path = [] } = await params;
  const groups = await loadGroups();
  if (!path.length) {
    return {
      groups,
      results: null,
      title: "Browse jobs",
      canonical: "/browse",
      indexable: groups.some((g) => g.indexable),
    };
  }
  // Catch-all params can carry encoded segments on a production server.
  const slug = path[1] ?? "";
  const group = groups.find(
    (g) =>
      g.kind === path[0] &&
      (g.slug === slug || encodeURIComponent(g.slug) === slug)
  );
  const paginated = path.length === 4 && path[2] === "page";
  if (path.length !== 2 && !paginated) {
    notFound();
  }
  const page = paginated ? parsePathPage(path[3] ?? "") : 1;
  if (!(group && page) || (page === 1 && path.length !== 2)) {
    notFound();
  }
  const { board } = await getSiteSettings();
  const companies = group.kind === "hiring" ? companiesFor(group) : null;
  const count = companies?.length ?? group.jobs.length;
  const totalPages = Math.ceil(count / board.jobsPerPage);
  const start = (page - 1) * board.jobsPerPage;
  const end = start + board.jobsPerPage;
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
      companies: companies?.slice(start, end),
      jobs: companies ? [] : group.jobs.slice(start, end),
      page,
      totalPages,
    },
    groups,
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
function Directory({ groups }: { groups: DiscoveryGroup[] }) {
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
                      {g.jobs.length}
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
        {companies.map(([slug, company]) => (
          <li key={slug}>
            <Link className={row} href={buildCompanyPath(slug)}>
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
  const { results, groups, title } = await resolvePage(params);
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
          <Directory groups={groups} />
        )}
      </article>
    </BoardShell>
  );
}
