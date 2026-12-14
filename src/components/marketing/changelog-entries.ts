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
      "Set up a board with bun run setup or Docker. The dashboard guides you through branding, publishing and trying sample jobs without an account.",
      "The job editor groups related fields, checks for a description and application destination, and links new listings to company profiles. Manual-only boards no longer show a Bordfeed credit.",
      "Run Bordful on one server with Docker Compose and PostgreSQL 17. Start with an empty board, publish your first job in the admin or import sample jobs from Bordfeed.",
      "Accept free submissions, charge for listings or offer featured upgrades through Stripe payment links. You review each listing before it goes live.",
      "Job seekers can browse by skill, salary or company, subscribe to daily or weekly email alerts, or follow the board through RSS, Atom or JSON Feed.",
      "We republished 1.0.0 with Docker support. If you installed the November build, check the upgrade guide before switching. The version number stayed the same.",
    ],
    link: {
      href: "https://github.com/craftled/bordful/releases/tag/v1.0.0",
      label: "Read the release notes ↗",
    },
    preview: true,
    date: "2026-12-14",
    title: "Bordful 1.0",
    version: "1.0.0",
  },
  {
    paragraphs: ["The previous edition stays on the airtable branch."],
    date: null,
    link: {
      href: "https://github.com/craftled/bordful/tree/airtable",
      label: "View the branch on GitHub ↗",
    },
    title: "0.x (Airtable edition)",
    version: "0.x",
  },
];
