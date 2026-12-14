import { listPublishedJobs } from "@/lib/read";
import type { JobListItem } from "@/lib/read/types";

import { BOARD_PREVIEW_SIZE } from "./constants";

export async function loadBoardPool(): Promise<JobListItem[]> {
  const listed = await listPublishedJobs({
    limit: BOARD_PREVIEW_SIZE,
    preview: true,
    page: 1,
  });

  return listed.items;
}
