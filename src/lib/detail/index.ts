import config from "@payload-config";
import { getPayload } from "payload";
import { cachedRead } from "@/lib/read/cache";

import { jobTag, READ_TAGS } from "@/lib/read/tags";
import type { JobListItem } from "@/lib/read/types";

import { querySimilarJobs } from "./queries";

export function getSimilarJobs(
  job: JobListItem,
  includeSamples: boolean
): Promise<JobListItem[]> {
  return cachedRead(
    async () => {
      const payload = await getPayload({ config });
      return querySimilarJobs(payload, job, includeSamples);
    },
    [
      "getSimilarJobs",
      job.slug,
      job.locationDisplay ?? "",
      includeSamples ? "samples" : "live",
    ],
    [READ_TAGS.jobs, jobTag(job.slug)]
  );
}
