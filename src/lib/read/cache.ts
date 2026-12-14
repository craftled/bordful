import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";

// In-flight loaders, keyed by namespaced cache key. Entries exist only while
// a loader is running and are removed on settle, so this map cannot grow
// without bound or serve stale data after the promise completes/fails.
const inFlight = new Map<string, Promise<unknown>>();

function coalesce<T>(key: string, load: () => Promise<T>): Promise<T> {
  const existing = inFlight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }
  // Invoke synchronously so concurrent callers in same tick see entry.
  let promise: Promise<T>;
  try {
    promise = Promise.resolve(load());
  } catch (err) {
    promise = Promise.reject(err);
  }
  inFlight.set(key, promise);
  // Delete only our own entry on settle (success or failure). Using
  // then(cleanup, cleanup) avoids creating an unhandled rejection branch.
  const cleanup = () => {
    if (inFlight.get(key) === promise) {
      inFlight.delete(key);
    }
  };
  promise.then(cleanup, cleanup);
  return promise;
}

// Next persists data across builds. Switching a checkout to a different
// database must not expose the previous board, even for one cache window.
export function cachedRead<T>(
  load: () => Promise<T>,
  keyParts: string[],
  tags: string[]
): Promise<T> {
  const namespace = createHash("sha256")
    .update(process.env.DATABASE_URL ?? "")
    .digest("hex");
  const dedupKey = JSON.stringify([namespace, ...keyParts]);

  if (process.env.NEXT_PHASE === "phase-production-build") {
    return coalesce(dedupKey, load);
  }

  // Coalesce *inside* unstable_cache: every request still goes through
  // unstable_cache with its own tags (so revalidateTag covers each caller),
  // while concurrent cache misses share a single loader invocation.
  // Cache hits never invoke the inner function, so hits are not coalesced
  // through this map and no extra in-memory caching layer is introduced.
  const cached = unstable_cache(
    () => coalesce(dedupKey, load),
    [namespace, ...keyParts],
    {
      revalidate: 300,
      tags,
    }
  );
  return cached();
}
