// Last line of defence for what reaches Sentry. DATA_COLLECTION in config.ts
// turns off what the SDK collects by itself; this removes secrets that arrive
// inside other strings, such as error messages, span URLs and breadcrumbs.

const FILTERED = "[Filtered]";

// Drizzle puts every bound value in the message: "Failed query: ...\nparams:
// ...". Those are emails, password hashes and token hashes. The newline is
// escaped when the message was already turned into JSON.
const QUERY_PARAMS = /(?<head>Failed query:[\s\S]*?(?:\n|\\n)params:)[\s\S]*/gu;
// Postgres unique violations: "Key (email)=(someone@example.com) already exists."
const PG_KEY_DETAIL = /(?<head>Key \([^)]*\)=)\([^)]*\)/gu;
const TOKEN_PARAM = /(?<head>[?&][\w-]*token=)[^&#\s"'\\]*/giu;
const TOKEN_PATH =
  /(?<head>\/(?:admin\/reset|admin\/verify|api\/users\/verify)\/)[^/?#\s"'\\]+/gu;

// Cyclic SDK objects that Sentry strips itself before sending.
const SKIPPED_KEYS = new Set(["sdkProcessingMetadata"]);
const MAX_DEPTH = 20;

export function scrubText(text: string): string {
  return text
    .replace(QUERY_PARAMS, `$<head> ${FILTERED}`)
    .replace(PG_KEY_DETAIL, `$<head>(${FILTERED})`)
    .replace(TOKEN_PARAM, `$<head>${FILTERED}`)
    .replace(TOKEN_PATH, `$<head>${FILTERED}`);
}

function scrubInto(value: object, seen: WeakSet<object>, depth: number): void {
  if (seen.has(value) || depth > MAX_DEPTH) {
    return;
  }
  seen.add(value);

  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    const item = record[key];
    if (SKIPPED_KEYS.has(key)) {
      continue;
    }
    if (typeof item === "string") {
      const clean = scrubText(item);
      if (clean !== item) {
        record[key] = clean;
      }
    } else if (item !== null && typeof item === "object") {
      scrubInto(item, seen, depth + 1);
    }
  }
}

// Scrubs an event or a span in place and returns it, for beforeSend and
// beforeSendSpan.
export function scrubPayload<T extends object>(payload: T): T {
  scrubInto(payload, new WeakSet(), 0);
  return payload;
}

// Server breadcrumbs from console calls copy whole error objects, database
// values included. The errors themselves are captured separately.
export function dropConsoleBreadcrumb<T extends { category?: string }>(
  breadcrumb: T
): T | null {
  return breadcrumb.category === "console" ? null : breadcrumb;
}

// Pages whose URL carries a one-time token. The browser SDK stays off there.
export function isTokenPage(pathname: string): boolean {
  return (
    pathname === "/alerts/confirm" ||
    pathname === "/alerts/unsubscribe" ||
    pathname.startsWith("/admin/reset/") ||
    pathname.startsWith("/admin/verify/")
  );
}
