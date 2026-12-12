import type { Metadata } from "next";

import { resolveServerUrl } from "@/config/server-url";
import { markdownPathFor } from "@/lib/docs/agent-docs-paths";
import { BORDFUL_ICONS } from "@/lib/seo/icons";

import { MARKETING_DESCRIPTION } from "./site";

const title = "Bordful | Free and Open Source Job Board Software";

const image = {
  alt: title,
  height: 630,
  url: "/marketing/bordful-job-board-software.png",
  width: 1200,
};

export function marketingLayoutMetadata(enabled: boolean): Metadata {
  if (!enabled) {
    return {};
  }

  return {
    description: MARKETING_DESCRIPTION,
    icons: BORDFUL_ICONS,
    metadataBase: new URL(resolveServerUrl()),
    openGraph: {
      description: MARKETING_DESCRIPTION,
      images: [image],
      locale: "en_US",
      siteName: "Bordful",
      title,
      type: "website",
    },
    title: {
      default: title,
      template: "%s | Bordful",
    },
    twitter: {
      card: "summary_large_image",
      creator: "@bordful",
      description: MARKETING_DESCRIPTION,
      images: [image.url],
      site: "@bordful",
      title,
    },
  };
}

// Per-page canonical and og:url. The layout does not know the path.
// markdownPath, when set, also advertises the page's markdown version via
// <link rel="alternate" type="text/markdown">; it resolves against
// metadataBase, not against the canonical path.
export function marketingPageMetadata(input: {
  description: string;
  markdownPath?: string;
  path: string;
  title: string;
}): Metadata {
  const base = marketingLayoutMetadata(true);

  return {
    ...base,
    alternates:
      input.markdownPath === undefined
        ? { canonical: input.path }
        : {
            canonical: input.path,
            types: { "text/markdown": input.markdownPath },
          },
    description: input.description,
    openGraph: {
      ...base.openGraph,
      description: input.description,
      title: input.title,
      url: input.path,
    },
    title: input.title,
    twitter: {
      ...base.twitter,
      description: input.description,
      title: input.title,
    },
  };
}

// `/` lives in the (site) group, outside the marketing layout, so it takes the
// same card here. The title is absolute: the board layout's template would
// otherwise append the site name.
export function marketingHomeMetadata(): Metadata {
  const base = marketingLayoutMetadata(true);

  return {
    ...base,
    // The home page's markdown URL is /index.md, not /.md.
    alternates: {
      canonical: "/",
      types: { "text/markdown": markdownPathFor("/") },
    },
    openGraph: {
      ...base.openGraph,
      url: "/",
    },
    title: { absolute: title },
  };
}
