import { getJobTextIndex } from "@/lib/read";

import { BOARD_PREVIEW_SIZE } from "./constants";
import type { BoardQuery } from "./query";
import { matchTextIndex } from "./text-index";

// If the index is unavailable, filterBoard can still match the card fields.
export async function withTextMatches(query: BoardQuery): Promise<BoardQuery> {
  if (query.q.length === 0) {
    return query;
  }

  const index = await getJobTextIndex({ limit: BOARD_PREVIEW_SIZE }).catch(
    () => []
  );

  return { ...query, textMatchIds: matchTextIndex(index, query.q) };
}
