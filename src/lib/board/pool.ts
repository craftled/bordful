import { cache } from "react";
import { listPublishedJobs } from "@/lib/read";
import type { JobListItem } from "@/lib/read/types";

import { BOARD_PREVIEW_SIZE } from "./constants";

export const loadBoardPool = cache(async function readPool(): Promise<
  JobListItem[]
> {
  const listed = await listPublishedJobs({
    limit: BOARD_PREVIEW_SIZE,
    preview: true,
    page: 1,
  });

  return listed.items;
});
