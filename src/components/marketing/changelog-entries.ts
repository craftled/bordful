export interface ChangelogEntry {
  date: string | null;
  link?: { href: string; label: string };
  paragraphs: readonly string[];
  preview?: boolean;
  title: string;
  version: string;
}

export function changelogDateLabel(entry: ChangelogEntry): string {
  return entry.date
    ? new Intl.DateTimeFormat("en-US", {
        dateStyle: "long",
        timeZone: "UTC",
      }).format(new Date(entry.date))
    : "Legacy";
}

export const changelogEntries: readonly ChangelogEntry[] = [
  {
    paragraphs: [
      "Start with an empty board using Docker Compose and PostgreSQL 17, or use the local setup command. The dashboard guides you through branding, publishing and importing sample jobs without a Bordfeed account.",
      "The job editor groups related fields, checks for a description and application destination, and links new listings to company profiles. Manual-only boards no longer show a Bordfeed credit.",
      "Accept free submissions, charge for listings or offer featured upgrades through Stripe payment links. You review each listing before it goes live.",
      "Job seekers can search all live jobs, browse by skill, salary or company, subscribe to daily or weekly email alerts, or follow the board through RSS, Atom or JSON Feed.",
      "If you installed an earlier 1.0.0 archive, read the upgrade guide before switching. The version number stayed the same, so the admin shows no update notice.",
    ],
    link: {
      href: "https://github.com/craftled/bordful/releases/tag/v1.0.0",
      label: "Read the release notes ↗",
    },
    preview: true,
    date: "2026-12-19",
    title: "Bordful 1.0",
    version: "1.0.0",
  },
  {
    paragraphs: [
      "The previous edition is unsupported. Moving to 1.0 requires a fresh installation.",
    ],
    date: null,
    link: {
      href: "https://github.com/craftled/bordful/releases/tag/v0.2.0",
      label: "View the v0.2.0 release on GitHub ↗",
    },
    title: "0.x (Airtable edition)",
    version: "0.x",
  },
];
