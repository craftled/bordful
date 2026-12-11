import type { FeedInput, FeedJob } from "./types";
import { escapeXml } from "./xml";

// Atom needs an updated date on the feed and on every entry. With no usable
// date the feed uses the epoch, never the clock, so the same jobs always emit
// the same XML.
const EPOCH = "1970-01-01T00:00:00Z";
const MILLISECONDS = /\.\d{3}Z$/u;

function atomDate(iso: string | null): string | null {
  if (!iso) {
    return null;
  }

  const time = Date.parse(iso);
  if (Number.isNaN(time)) {
    return null;
  }

  return new Date(time).toISOString().replace(MILLISECONDS, "Z");
}

function newestAtomDate(jobs: FeedJob[]): string | null {
  let newest = Number.NEGATIVE_INFINITY;

  for (const job of jobs) {
    const time = job.publishedAt ? Date.parse(job.publishedAt) : Number.NaN;
    if (!Number.isNaN(time) && time > newest) {
      newest = time;
    }
  }

  return Number.isFinite(newest)
    ? atomDate(new Date(newest).toISOString())
    : null;
}

export function buildAtomEntry(
  job: FeedJob,
  siteUrl: string,
  feedUpdated: string
): string {
  const url = escapeXml(`${siteUrl}/jobs/${job.slug}`);
  const published = atomDate(job.publishedAt);

  return [
    "<entry>",
    `<title>${escapeXml(`${job.title} at ${job.companyName}`)}</title>`,
    `<link rel="alternate" type="text/html" href="${url}"/>`,
    `<id>${url}</id>`,
    `<updated>${published ?? feedUpdated}</updated>`,
    published ? `<published>${published}</published>` : "",
    `<author><name>${escapeXml(job.companyName)}</name></author>`,
    `<summary type="text">${escapeXml(job.descriptionText)}</summary>`,
    "</entry>",
  ]
    .filter((part) => part.length > 0)
    .join("");
}

export function buildAtomFeed(input: FeedInput): string {
  const updated = newestAtomDate(input.jobs) ?? EPOCH;
  const home = escapeXml(`${input.siteUrl}/`);
  const self = escapeXml(`${input.siteUrl}/atom.xml`);
  const entries = input.jobs
    .map((job) => buildAtomEntry(job, input.siteUrl, updated))
    .join("");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<feed xmlns="http://www.w3.org/2005/Atom">',
    `<title>${escapeXml(input.siteName)}</title>`,
    `<subtitle>${escapeXml(input.siteDescription)}</subtitle>`,
    `<link rel="self" type="application/atom+xml" href="${self}"/>`,
    `<link rel="alternate" type="text/html" href="${home}"/>`,
    `<id>${home}</id>`,
    `<updated>${updated}</updated>`,
    entries,
    "</feed>",
  ].join("");
}
