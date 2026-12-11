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

// Keys that hold a URL or its query string, in events, spans and breadcrumbs.
// urlQueryParams: false does not cover the server span attribute http.target,
// so "/jobs?q=nurse" arrived in Sentry with the visitor's search.
const URL_KEYS = new Set(["http.target", "http.url", "url", "url.full"]);
// Keys that hold only the query string, with no path to match on.
const QUERY_KEYS = new Set(["http.query", "query_string", "url.query"]);
// Span names and descriptions carry "GET /jobs?q=nurse" for fetch spans.
const URL_TEXT_KEYS = new Set(["description", "name", "transaction"]);
const URL_WITH_QUERY =
  /(?<url>(?:https?:\/\/[^\s?#"'\\]+|\/[^\s?#"'\\]*))\?[^\s#"'\\]*/gu;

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

// Drops the query string, which is where search terms and emails travel. The
// path and the hash stay.
export function stripQuery(text: string): string {
  return text.replace(URL_WITH_QUERY, "$<url>");
}

// Empties a query-only field. A span attribute is wrapped as { value, type },
// so the wrapper stays and only its value goes.
function blankQuery(record: Record<string, unknown>, key: string): void {
  const item = record[key];
  if (typeof item === "string") {
    record[key] = "";
  } else if (item !== null && typeof item === "object") {
    const wrapped = item as Record<string, unknown>;
    record[key] =
      typeof wrapped.value === "string" ? { ...wrapped, value: "" } : "";
  }
}

function scrubInto(
  value: object,
  seen: WeakSet<object>,
  depth: number,
  inUrl = false
): void {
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
    if (QUERY_KEYS.has(key)) {
      blankQuery(record, key);
      continue;
    }
    const urlKey = inUrl || URL_KEYS.has(key);
    if (typeof item === "string") {
      let clean = scrubText(item);
      if (urlKey || URL_TEXT_KEYS.has(key)) {
        clean = stripQuery(clean);
      }
      if (clean !== item) {
        record[key] = clean;
      }
    } else if (item !== null && typeof item === "object") {
      scrubInto(item, seen, depth + 1, urlKey);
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
