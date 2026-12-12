import { expect, test } from "vitest";

import {
  marketingHomeMetadata,
  marketingLayoutMetadata,
  marketingPageMetadata,
} from "./metadata";
import { MARKETING_DESCRIPTION } from "./site";

test("marketing layout metadata is empty when the flag is off", () => {
  expect(marketingLayoutMetadata(false)).toEqual({});
});

test("marketing layout metadata is the Bordful card when the flag is on", () => {
  const metadata = marketingLayoutMetadata(true);

  expect(metadata.title).toEqual({
    default: "Bordful | Free and Open Source Job Board Software",
    template: "%s | Bordful",
  });
  expect(metadata.description).toBe(MARKETING_DESCRIPTION);
  expect(metadata.icons).toEqual({
    apple: "/marketing/apple-icon.png",
    icon: "/marketing/icon.svg",
  });
  expect(metadata.openGraph).toMatchObject({
    images: [
      {
        height: 630,
        url: "/marketing/bordful-job-board-software.png",
        width: 1200,
      },
    ],
    siteName: "Bordful",
  });
  expect(metadata.twitter).toMatchObject({
    creator: "@bordful",
    site: "@bordful",
  });
  expect(metadata.metadataBase).toBeInstanceOf(URL);
});

test("the marketing home takes the same card with its own title", () => {
  const layout = marketingLayoutMetadata(true);
  const home = marketingHomeMetadata();

  expect(home.title).toEqual({
    absolute: "Bordful | Free and Open Source Job Board Software",
  });
  expect(home.description).toBe(MARKETING_DESCRIPTION);
  expect(home.icons).toEqual(layout.icons);
  expect(home.openGraph).toEqual({ ...layout.openGraph, url: "/" });
  expect(home.twitter).toEqual(layout.twitter);
  expect(home.alternates).toEqual({
    canonical: "/",
    // The home page's markdown URL is /index.md, not /.md.
    types: { "text/markdown": "/index.md" },
  });
  expect(home.metadataBase).toBeInstanceOf(URL);
});

test("a marketing page sets its own canonical and og:url", () => {
  const page = marketingPageMetadata({
    description: "Community boards.",
    path: "/showcase",
    title: "Showcase",
  });

  expect(page.alternates).toEqual({ canonical: "/showcase" });
  expect(page.description).toBe("Community boards.");
  expect(page.title).toBe("Showcase");
  expect(page.icons).toEqual(marketingLayoutMetadata(true).icons);
  expect(page.openGraph).toMatchObject({
    description: "Community boards.",
    title: "Showcase",
    url: "/showcase",
  });
  expect(page.twitter).toMatchObject({
    description: "Community boards.",
    title: "Showcase",
  });
});

test("markdownPath advertises the markdown alternate without it", () => {
  const without = marketingPageMetadata({
    description: "Guides.",
    path: "/docs/deploy",
    title: "Deploy | Docs",
  });
  expect(without.alternates).toEqual({ canonical: "/docs/deploy" });

  const withMarkdown = marketingPageMetadata({
    description: "Guides.",
    markdownPath: "/docs/deploy.md",
    path: "/docs/deploy",
    title: "Deploy | Docs",
  });
  expect(withMarkdown.alternates).toEqual({
    canonical: "/docs/deploy",
    types: { "text/markdown": "/docs/deploy.md" },
  });
});
