import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { BoardListing } from "@/components/board/board-listing";
import { BoardShell } from "@/components/board/board-shell";
import { isMarketingEnabled } from "@/config/flags";
import { canonicalSearchRedirect } from "@/lib/board/canonical";
import { loadView, summaryFor, usesDatabase } from "@/lib/board/data";
import { loadBoardPool } from "@/lib/board/pool";
import type { BoardSearchParams } from "@/lib/board/query";
import { parseBoardQuery, urlSearchParamsFromRecord } from "@/lib/board/query";
import { withTextMatches } from "@/lib/board/text-search";
import { getSiteSettings } from "@/lib/read";

export const metadata: Metadata = {
  robots: { follow: true, index: false },
  title: "Search",
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<BoardSearchParams>;
}) {
  const settings = await getSiteSettings();
  const options = { defaultPerPage: settings.board.jobsPerPage };
  const params = urlSearchParamsFromRecord(await searchParams);
  const after = params.get("after") ?? undefined;
  params.delete("after");
  const cards = await loadBoardPool();
  const target = canonicalSearchRedirect(
    params,
    options,
    cards,
    (await summaryFor(cards))?.taxonomy
  );
  if (target) {
    redirect(target);
  }

  const parsed = parseBoardQuery(params, options);
  const query = usesDatabase(cards) ? parsed : await withTextMatches(parsed);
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
        listingTitle="Results"
        marketing={isMarketingEnabled()}
        options={options}
        postJob={settings.postJob.enabled ? settings.postJob : null}
        prepared={prepared}
        query={query}
      />
    </BoardShell>
  );
}
