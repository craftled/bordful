import {
  Bell,
  Briefcase,
  CreditCard,
  Filter,
  Palette,
  Plug,
  Rss,
  Shield,
} from "lucide-react";

import { Container } from "./container";
import { FEATURES_GRID_HEADER } from "./features-content";
import { Section } from "./section";

export const FEATURES_PAGE_ITEMS = [
  {
    description:
      "A job list with search, sorting by newest, oldest or salary, pagination, company pages, and a detail page for every job. Visitors can save and mark jobs as applied, kept in their own browser.",
    icon: Briefcase,
    title: "The job board",
  },
  {
    description:
      "Narrow the list by job type, level, salary range, language, remote only, and visa sponsorship. Browse by location, level, type and language archives.",
    icon: Filter,
    title: "Filters",
  },
  {
    description:
      "Visitors confirm their email to receive weekly or daily digests. Enable alerts with Resend, a sender email and your postal address.",
    icon: Bell,
    title: "Email alerts",
  },
  {
    description:
      "Accept free submissions, sell paid listings or offer featured upgrades. Editors review and publish jobs in the admin.",
    icon: CreditCard,
    title: "Post a Job",
  },
  {
    description:
      "Colors, fonts and radius come from Site settings and apply on the next page load, with no redeploy. Component slots let you replace the header, footer or job card extras.",
    icon: Palette,
    title: "Theming",
  },
  {
    description:
      "RSS, Atom and JSON feeds of the newest jobs, a sitemap, and JobPosting structured data on eligible listings. Sample jobs are kept out of all of them.",
    icon: Rss,
    title: "SEO and feeds",
  },
  {
    description:
      "Try sample jobs from Bordfeed or connect your own feed. Schedule imports on your server and set a daily credit limit.",
    icon: Plug,
    title: "Bordfeed sync",
  },
  {
    description:
      "Payload gives editors an admin at /admin for jobs and site settings. Sign-in locks for 10 minutes after 5 failed attempts.",
    icon: Shield,
    title: "Admin",
  },
] as const;

export function FeaturesPageGrid() {
  return (
    <Section>
      <Container className="grid items-start gap-8 px-6 lg:grid-cols-[1fr_2fr] lg:gap-16">
        <div className="flex flex-col gap-3 lg:sticky lg:top-24">
          <h2 className="flex flex-col text-[28px] leading-9 font-medium tracking-[-0.01em]">
            <span>{FEATURES_GRID_HEADER.heading[0]}</span>{" "}
            <span className="text-foreground/60">
              {FEATURES_GRID_HEADER.heading[1]}
            </span>
          </h2>
          <p className="text-muted-foreground text-[15px] leading-6">
            {FEATURES_GRID_HEADER.lede}
          </p>
        </div>
        <ul className="grid gap-x-10 sm:grid-cols-2">
          {FEATURES_PAGE_ITEMS.map((feature) => (
            <li
              className="border-line flex flex-col gap-2 border-t py-7 first:border-0 first:pt-0 sm:nth-2:border-0 sm:nth-2:pt-0"
              key={feature.title}
            >
              <span className="mb-3">
                <feature.icon
                  aria-hidden="true"
                  className="size-5"
                  strokeWidth={1.4}
                />
              </span>
              <h3 className="text-foreground text-base leading-6 font-medium">
                {feature.title}
              </h3>
              <p className="text-muted-foreground text-[15px] leading-6">
                {feature.description}
              </p>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}
