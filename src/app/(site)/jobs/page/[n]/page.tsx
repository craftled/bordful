import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { BoardListing } from "@/components/board/board-listing";
import { BoardShell } from "@/components/board/board-shell";
import { isMarketingEnabled } from "@/config/flags";
import { loadView } from "@/lib/board/data";
import { buildBoardPagePath, parsePathPage } from "@/lib/board/paths";
import { loadBoardPool } from "@/lib/board/pool";
import { parseBoardQuery } from "@/lib/board/query";
import { getSiteSettings } from "@/lib/read";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ n: string }>;
}): Promise<Metadata> {
  const { n } = await params;
  const page = parsePathPage(n);
  if (page === null) {
    notFound();
  }
  return {
    alternates: { canonical: buildBoardPagePath(isMarketingEnabled(), page) },
    title: `Jobs, page ${page}`,
  };
}

export default async function BoardPageNumber({
  params,
  searchParams,
}: {
  searchParams: Promise<{ after?: string }>;
  params: Promise<{ n: string }>;
}) {
  const { n } = await params;
  const page = parsePathPage(n);
  if (page === null) {
    notFound();
  }

  const marketing = isMarketingEnabled();
  if (page === 1) {
    permanentRedirect(buildBoardPagePath(marketing, 1));
  }

  const [settings, cards] = await Promise.all([
    getSiteSettings(),
    loadBoardPool(),
  ]);
  const options = { defaultPerPage: settings.board.jobsPerPage };
  const query = {
    ...parseBoardQuery(new URLSearchParams(""), options),
    page,
  };
  const { after } = await searchParams;
  const prepared = await loadView(cards, query, after);
  if (prepared.outOfRange) {
    notFound();
  }

  return (
    <BoardShell fullBleed search={{ options, query }}>
      <BoardListing
        alertsEnabled={settings.alerts.enabled}
        cards={cards}
        heading={settings.board.title || "Latest jobs"}
        intro={settings.board.description}
        layout="app"
        marketing={marketing}
        options={options}
        postJob={settings.postJob.enabled ? settings.postJob : null}
        prepared={prepared}
        query={query}
      />
    </BoardShell>
  );
}
