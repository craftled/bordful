import type { Archive } from "@/lib/read/board-search";
import type { JobListItem } from "@/lib/read/types";
import { BOARD_PREVIEW_SIZE } from "./constants";
import type { BoardQuery } from "./query";
import {
  MIN_INDEXED_ARCHIVE_JOBS,
  taxonomyArchiveMetadata as metadataFor,
} from "./taxonomy";
import { buildBoardView } from "./view";

// The preview is exhaustive only on small boards. Never use it to rule out
// a match once the sentinel row is present.
export function usesDatabase(cards: readonly JobListItem[]) {
  return cards.length >= BOARD_PREVIEW_SIZE;
}
export async function summaryFor(cards: readonly JobListItem[]) {
  if (!usesDatabase(cards)) {
    return null;
  }
  const { boardSummary } = await import("@/lib/read/board-summary");
  return boardSummary();
}
export async function loadView(
  cards: JobListItem[],
  query: BoardQuery,
  after?: string,
  archive?: Archive
) {
  if (!(usesDatabase(cards) || archive)) {
    return buildBoardView(cards, query);
  }
  const { searchBoard } = await import("@/lib/read/board-search");
  return searchBoard(query, archive, after);
}

export async function taxonomyArchiveMetadata(
  ...args: Parameters<typeof metadataFor>
) {
  const [kind, value, , cards] = args;
  const metadata = metadataFor(...args);
  if (!(usesDatabase(cards) && metadata.robots)) {
    return metadata;
  }
  const { hasIndexableArchive } = await import("@/lib/read/board-search");
  if (await hasIndexableArchive({ kind, value }, MIN_INDEXED_ARCHIVE_JOBS)) {
    metadata.robots = undefined;
  }
  return metadata;
}
