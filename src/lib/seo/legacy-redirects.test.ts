import { readFileSync } from "node:fs";

import { expect, test } from "vitest";

import {
  hostRedirects,
  legacyRedirects,
  legacyRedirectsFor,
} from "./legacy-redirects";

test("retired marketing URLs redirect with 301", () => {
  expect(legacyRedirects).toEqual([
    { destination: "/", source: "/blog", statusCode: 301 },
    { destination: "/", source: "/blog/:path*", statusCode: 301 },
    { destination: "/", source: "/use-cases", statusCode: 301 },
    { destination: "/", source: "/use-cases/:path*", statusCode: 301 },
    {
      destination: "/docs/deploy",
      source: "/docs/quick-start",
      statusCode: 301,
    },
    { destination: "/faq", source: "/help", statusCode: 301 },
    { destination: "/", source: "/pricing", statusCode: 301 },
    { destination: "/index.md", source: "/pricing.md", statusCode: 301 },
    {
      destination: "/marketing/icon.svg",
      source: "/icon.png",
      statusCode: 301,
    },
    {
      destination: "/marketing/apple-icon.png",
      source: "/apple-icon.png",
      statusCode: 301,
    },
    {
      destination: "/manifest.webmanifest",
      source: "/manifest.json",
      statusCode: 301,
    },
  ]);
});

test("legacy redirects only apply when marketing is on", () => {
  expect(legacyRedirectsFor({})).toEqual([]);
  expect(legacyRedirectsFor({ BORDFUL_MARKETING: "false" })).toEqual([]);
  expect(legacyRedirectsFor({ BORDFUL_MARKETING: "true" })).toEqual([
    ...legacyRedirects,
  ]);
});

test("the demo.bordful.com host rule stays in vercel.json", () => {
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    redirects: unknown;
  };

  expect(vercel.redirects).toEqual([
    {
      destination: "https://bordful.com/jobs",
      has: [{ type: "host", value: "demo.bordful.com" }],
      source: "/:path*",
      statusCode: 301,
    },
  ]);
});

test("hostRedirects sends demo and www hosts to bordful.com, marketing only", () => {
  expect(hostRedirects({ BORDFUL_MARKETING: "true" })).toEqual([
    {
      destination: "https://bordful.com/jobs",
      has: [{ type: "host", value: "demo\\.bordful\\.com" }],
      permanent: true,
      source: "/:path*",
    },
    {
      destination: "https://bordful.com/:path*",
      has: [{ type: "host", value: "www\\.bordful\\.com" }],
      permanent: true,
      source: "/:path*",
    },
  ]);
  expect(hostRedirects({})).toEqual([]);
});

test("hostRedirects patterns match only the exact hosts", () => {
  const patterns = hostRedirects({ BORDFUL_MARKETING: "true" }).map(
    (redirect) => new RegExp(`^${redirect.has[0]?.value}$`, "u")
  );
  const hosts = ["demo.bordful.com", "www.bordful.com"];
  for (const [index, pattern] of patterns.entries()) {
    expect(pattern.test(hosts[index] ?? "")).toBe(true);
  }
  for (const host of [
    "demo-bordful.com",
    "www-bordful.com",
    "wwwxbordful.com",
  ]) {
    expect(patterns.some((pattern) => pattern.test(host))).toBe(false);
  }
});
