import { attachDatabasePool } from "@vercel/functions";

type Pool = Parameters<typeof attachDatabasePool>[0];

// Idle connections close after this long. On Vercel the function instance
// stays awake until they have, so keep it short.
export const POOL_IDLE_TIMEOUT_MS = 5000;

// Vercel pauses a function instance between requests. A connection left open
// across a pause can be dropped by the database or the network, and the next
// query that reuses it fails with "Connection terminated unexpectedly".
// attachDatabasePool keeps the instance awake until idle connections have
// closed. Off Vercel it does nothing.
export function attachPayloadPool(
  db: unknown,
  attach: (pool: Pool) => void = attachDatabasePool
): boolean {
  const pool =
    db !== null && typeof db === "object" && "pool" in db ? db.pool : null;
  if (pool === null || typeof pool !== "object") {
    return false;
  }
  attach(pool as Pool);
  return true;
}
