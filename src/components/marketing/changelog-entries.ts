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
      "Bordful 1.0 runs on Payload 4, Postgres and Node.js 26 LTS. The original release included a Vercel deployment button and sample jobs from Bordfeed.",
      "Connect your own Bordfeed feed or let employers pay to post through a Stripe payment link. You review each listing before it goes live.",
      "Job seekers can subscribe to daily or weekly emails through Resend, or follow the board through RSS or JSON Feed. Eligible job pages include JobPosting structured data.",
    ],
    link: {
      href: "https://github.com/craftled/bordful/blob/main/CHANGELOG.md",
      label: "See changes since the release ↗",
    },
    preview: true,
    date: "2026-11-03",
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
