import config from "@payload-config";
import type { Payload } from "payload";
import { getPayload } from "payload";
import { cachedRead } from "@/lib/read/cache";

import { READ_TAGS } from "./tags";

/** Number of live jobs a company has. Sample jobs count only when the board shows samples. */
export async function queryCompanyJobCount(
  payload: Payload,
  companySlug: string,
  includeSamples: boolean
): Promise<number> {
  const result = await payload.count({
    collection: "jobs",
    overrideAccess: false,
    where: {
      and: [
        { companySlug: { equals: companySlug } },
        ...(includeSamples
          ? []
          : [{ origin: { not_equals: "bordfeed_sample" } }]),
      ],
    },
  });

  return result.totalDocs;
}

export function getCompanyJobCount(
  companySlug: string,
  includeSamples: boolean
): Promise<number> {
  const load = async () => {
    const payload = await getPayload({ config });
    return queryCompanyJobCount(payload, companySlug, includeSamples);
  };

  return cachedRead(
    load,
    ["getCompanyJobCount", companySlug, includeSamples ? "samples" : "live"],
    [READ_TAGS.jobs]
  );
}
