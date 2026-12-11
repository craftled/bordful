import { expect, test } from "vitest";

import {
  dropConsoleBreadcrumb,
  isTokenPage,
  scrubPayload,
  scrubText,
  stripQuery,
} from "./scrub";

test("database values are removed from failed query messages", () => {
  const message =
    'Failed query: select * from "users" where "email" = $1\nparams: owner@example.com,1';
  expect(scrubText(message)).toBe(
    'Failed query: select * from "users" where "email" = $1\nparams: [Filtered]'
  );
  expect(scrubText(JSON.stringify({ message }))).not.toContain("owner@");
  expect(scrubText("Key (email)=(owner@example.com) already exists.")).toBe(
    "Key (email)=([Filtered]) already exists."
  );
});

test("tokens are removed from URLs and the rest is kept", () => {
  expect(scrubText("/alerts/confirm?a=1&token=secret&b=2")).toBe(
    "/alerts/confirm?a=1&token=[Filtered]&b=2"
  );
  expect(scrubText("https://example.com/admin/reset/secret?x=1")).toBe(
    "https://example.com/admin/reset/[Filtered]?x=1"
  );
  expect(scrubText("/jobs/engineer?q=token")).toBe("/jobs/engineer?q=token");
});

test("events and spans are scrubbed at every level, cycles included", () => {
  const event: Record<string, unknown> = {
    count: 1,
    exception: { values: [{ value: "Failed query: x\nparams: secret" }] },
    spans: [
      { attributes: { "http.target": { value: "/alerts?token=secret" } } },
    ],
  };
  event.self = event;
  const scrubbed = scrubPayload(event);
  expect(scrubbed).toBe(event);
  event.self = undefined;
  expect(JSON.stringify(event)).not.toContain("secret");
  expect(event.count).toBe(1);
});

test("query strings are dropped from URLs, keeping path and hash", () => {
  expect(stripQuery("/jobs?q=nurse&email=a@b.co#top")).toBe("/jobs#top");
  expect(stripQuery("GET https://example.com/jobs?q=nurse")).toBe(
    "GET https://example.com/jobs"
  );
  expect(stripQuery("/jobs/engineer")).toBe("/jobs/engineer");
  expect(stripQuery("Search failed for what? maybe")).toBe(
    "Search failed for what? maybe"
  );
});

test("search terms are removed from span attributes and request fields", () => {
  const event = {
    request: { query_string: "q=nurse", url: "https://x.test/jobs?q=nurse" },
    spans: [
      {
        description: "GET /api/search?q=nurse",
        attributes: {
          "http.target": { type: "string", value: "/jobs?q=nurse&a=1" },
          "http.query": { type: "string", value: "?q=nurse" },
          "http.route": { type: "string", value: "/jobs" },
        },
      },
    ],
    breadcrumbs: [{ data: { url: "/jobs?q=nurse" } }],
  };
  const out = JSON.stringify(scrubPayload(event));
  expect(out).not.toContain("nurse");
  expect(out).toContain('"/jobs"');
});

test("only console breadcrumbs are dropped", () => {
  expect(dropConsoleBreadcrumb({ category: "console" })).toBeNull();
  expect(dropConsoleBreadcrumb({ category: "http" })).toEqual({
    category: "http",
  });
});

test("token pages keep the browser SDK off", () => {
  expect(isTokenPage("/alerts/confirm")).toBe(true);
  expect(isTokenPage("/alerts/unsubscribe")).toBe(true);
  expect(isTokenPage("/admin/reset/abc")).toBe(true);
  expect(isTokenPage("/alerts")).toBe(false);
  expect(isTokenPage("/admin")).toBe(false);
});
