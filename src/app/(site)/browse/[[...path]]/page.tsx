import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { AppLink as Link } from "@/components/app-link";
import { BoardShell } from "@/components/board/board-shell";
import type { DiscoveryGroup } from "@/lib/board/discovery";
import {
  discoveryGroups,
  discoveryPath,
  discoveryTitles,
} from "@/lib/board/discovery";
import { buildCompanyPath, buildJobPath } from "@/lib/board/paths";
import { getSitemapJobs } from "@/lib/seo/queries";

interface Props {
  params: Promise<{ path?: string[] }>;
}
const loadGroups = cache(async () => discoveryGroups(await getSitemapJobs()));

async function resolvePage(params: Props["params"]) {
  const { path = [] } = await params;
  const groups = await loadGroups();
  if (!path.length) {
    return {
      groups,
      title: "Browse jobs",
      canonical: "/browse",
      indexable: groups.some((g) => g.indexable),
    };
  }
  const group = groups.find((g) => g.kind === path[0] && g.slug === path[1]);
  if (path.length !== 2 || !group) {
    notFound();
  }
  const title =
    group.kind === "hiring"
      ? `Companies hiring for ${group.label} roles`
      : `${group.label} jobs`;
  return {
    group,
    groups,
    title,
    canonical: discoveryPath(group),
    indexable: group.indexable,
  };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { title, canonical, indexable } = await resolvePage(params);
  return {
    title,
    alternates: { canonical },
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

function Results({ group }: { group: DiscoveryGroup }) {
  if (group.kind === "hiring") {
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
    return (
      <ul>
        {[...companies].map(([slug, company]) => (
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
        {group.jobs.map((job) => (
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
  const { group, groups, title } = await resolvePage(params);
  return (
    <BoardShell fullBleed>
      <article className="mx-auto w-full max-w-[1104px] space-y-6 px-4 py-8">
        {group ? (
          <Link
            className="text-muted-foreground text-sm hover:underline"
            href="/browse"
          >
            Browse all groups
          </Link>
        ) : null}
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        {group ? <Results group={group} /> : <Directory groups={groups} />}
      </article>
    </BoardShell>
  );
}
