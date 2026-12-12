import type { Metadata } from "next";

const IMAGE = {
  alt: "Bordful | Free and Open Source Job Board Software",
  height: 630,
  url: "/marketing/bordful-job-board-software.png",
  width: 1200,
};

export function jobsIndexMetadata(input: {
  description: string;
  marketing: boolean;
  siteUrl: string;
}): Metadata {
  const siteUrl = input.siteUrl.endsWith("/")
    ? input.siteUrl.slice(0, -1)
    : input.siteUrl;
  const url = `${siteUrl}/jobs`;

  return {
    alternates: {
      canonical: url,
      types: {
        "application/atom+xml": `${siteUrl}/atom.xml`,
        "application/feed+json": `${siteUrl}/feed.json`,
        "application/rss+xml": `${siteUrl}/feed.xml`,
        // Served only on a marketing build; a fork gets no link to a 404.
        ...(input.marketing ? { "text/markdown": `${siteUrl}/jobs.md` } : {}),
      },
    },
    description: input.description,
    metadataBase: new URL(siteUrl),
    openGraph: {
      description: input.description,
      images: input.marketing ? [IMAGE] : undefined,
      title: "Jobs",
      url,
    },
    title: "Jobs",
    twitter: {
      card: input.marketing ? "summary_large_image" : "summary",
      description: input.description,
      images: input.marketing ? [IMAGE.url] : undefined,
      title: "Jobs",
    },
  };
}
