import config from "@payload-config";
import { sql } from "@payloadcms/db-postgres";
import { getPayload } from "payload";
import { toJobListItem } from "./mappers";
import { JOB_LIST_POPULATE, JOB_LIST_SELECT } from "./queries";
import type { JobListItem } from "./types";

export type Statement = ReturnType<typeof sql>;
export async function rows<T>(statement: Statement): Promise<T[]> {
  const payload = await getPayload({ config });
  const executor = payload.db as unknown as {
    drizzle: { execute: (query: Statement) => Promise<{ rows: T[] }> };
  };
  return (await executor.drizzle.execute(statement)).rows;
}
// Same predicate as the public Jobs read rule. Hydrate only returned IDs,
// through Payload, with the public access check and field projection intact.
export const visible = sql`j._status='published' and (j.valid_through is null or j.valid_through>now())`;
export async function hydrate(ids: number[]): Promise<JobListItem[]> {
  if (!ids.length) {
    return [];
  }
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: "jobs",
    draft: false,
    overrideAccess: false,
    depth: 1,
    pagination: false,
    limit: ids.length,
    where: { id: { in: ids } },
    select: JOB_LIST_SELECT,
    populate: JOB_LIST_POPULATE,
  });
  const cards = new Map(result.docs.map((doc) => [doc.id, toJobListItem(doc)]));
  return ids.flatMap((id) => cards.get(id) ?? []);
}
