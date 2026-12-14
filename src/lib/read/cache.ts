import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";

// Next persists data across builds. Switching a checkout to a different
// database must not expose the previous board, even for one cache window.
export function cachedRead<T>(
  load: () => Promise<T>,
  keyParts: string[],
  tags: string[]
): Promise<T> {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return load();
  }
  const namespace = createHash("sha256")
    .update(process.env.DATABASE_URL ?? "")
    .digest("hex");
  return unstable_cache(load, [namespace, ...keyParts], {
    revalidate: 300,
    tags,
  })();
}
