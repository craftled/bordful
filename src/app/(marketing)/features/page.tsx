import type { Metadata } from "next";
import { AppLink as Link } from "@/components/app-link";
import { marketingButton } from "@/components/marketing/button-styles";
import { Container } from "@/components/marketing/container";
import {
  FEATURES_PAGE_CTA,
  FEATURES_PAGE_HERO,
  FEATURES_PAGE_STATS,
} from "@/components/marketing/features-content";
import { FeaturesPageGrid } from "@/components/marketing/features-page-grid";
import { DEPLOY_URL } from "@/components/marketing/links";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { Section } from "@/components/marketing/section";
import { SectionHeader } from "@/components/marketing/section-header";
import { ThemedImage } from "@/components/marketing/shots";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { markdownPathFor } from "@/lib/docs/agent-docs-paths";
import { agentPageDescription } from "@/lib/docs/agent-pages";

export const metadata: Metadata = marketingPageMetadata({
  description: agentPageDescription("/features"),
  markdownPath: markdownPathFor("/features"),
  path: "/features",
  title: "Features",
});

const STATS = FEATURES_PAGE_STATS;

function FeaturesStats() {
  return (
    <section
      aria-label="Bordful at a glance"
      className="border-line mx-6 border-y md:mx-10"
    >
      <dl className="grid grid-cols-3">
        {STATS.map((stat) => (
          <div
            className="border-line flex flex-col gap-2 border-l px-2 py-6 first:border-0 first:pl-0 last:pr-0 md:px-10 md:py-10"
            key={stat.value}
          >
            <dt className="text-muted-foreground order-2 text-xs leading-4 md:text-sm">
              {stat.label}
            </dt>
            <dd className="text-foreground order-1 text-xl leading-7 font-medium tracking-[-0.02em] md:text-4xl">
              {stat.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function FeaturesPage() {
  assertMarketingEnabled();

  return (
    <>
      <Section className="border-b-0" padding="hero">
        <Container className="grid items-center gap-8 px-6 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
          <div className="flex flex-col gap-6">
            <SectionHeader
              description={FEATURES_PAGE_HERO.lede}
              eyebrow={FEATURES_PAGE_HERO.eyebrow}
              headingLevel="h1"
              title={FEATURES_PAGE_HERO.heading[0]}
              titleMuted={FEATURES_PAGE_HERO.heading[1]}
            />
            <div className="flex flex-wrap gap-2">
              <Link className={marketingButton()} href={DEPLOY_URL}>
                {FEATURES_PAGE_HERO.links.deploy}
              </Link>{" "}
              <Link className={marketingButton("outline")} href="/jobs">
                {FEATURES_PAGE_HERO.links.demo}
              </Link>
            </div>
          </div>
          <div className="bg-muted ring-line relative aspect-[1.55] overflow-hidden rounded-lg ring-1 ring-inset">
            <ThemedImage
              alt="A job listing with company details and an apply button"
              className="ring-line absolute top-[10%] left-[8%] w-[123%] max-w-none rounded-md shadow-(--shadow-panel) ring-1"
              name="jobLight"
              priority="all"
            />
          </div>
        </Container>
      </Section>
      <FeaturesStats />
      <FeaturesPageGrid />
      <MarketingCta
        actions={[
          {
            href: DEPLOY_URL,
            label: FEATURES_PAGE_HERO.links.deploy,
          },
          { href: "/jobs", label: FEATURES_PAGE_HERO.links.demo },
        ]}
        description={FEATURES_PAGE_CTA.description}
        title={FEATURES_PAGE_CTA.heading[0]}
        titleMuted={FEATURES_PAGE_CTA.heading[1]}
      />
    </>
  );
}
