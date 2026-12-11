import { ValidationError } from "payload";

const MAX_CAUSES = 5;
// Postgres classes 22 (bad data) and 23 (broken constraint). Anything else,
// such as a lost connection, is not the job's fault.
const DATA_ERROR_CODE = /^2[23][0-9A-Z]{3}$/u;

// True when one job's own data was refused, so a sync can skip that job. Any
// other error must still end the sync, or an outage would skip every job.
export function isBadJobError(error: unknown): boolean {
  let current: unknown = error;
  for (let depth = 0; depth < MAX_CAUSES; depth += 1) {
    if (!(current instanceof Error)) {
      return false;
    }
    if (current instanceof ValidationError) {
      return true;
    }
    const code = "code" in current ? current.code : null;
    if (typeof code === "string" && DATA_ERROR_CODE.test(code)) {
      return true;
    }
    current = current.cause;
  }
  return false;
}
