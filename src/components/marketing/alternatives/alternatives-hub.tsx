import { AppLink as Link } from "@/components/app-link";
import { marketingButton } from "@/components/marketing/button-styles";
import { Container } from "@/components/marketing/container";
import { DEPLOY_URL } from "@/components/marketing/links";
import { MarketingCta } from "@/components/marketing/marketing-cta";
import { Section } from "@/components/marketing/section";
import { SectionHeader } from "@/components/marketing/section-header";
import { GITHUB_URL } from "@/components/marketing/site";

import { Breadcrumb } from "./breadcrumb";
import {
  ALTERNATIVES,
  ALTERNATIVES_HUB,
  ALTERNATIVES_HUB_CTA,
  formatCheckedOn,
} from "./registry";

export function AlternativesHub() {
  return (
    <>
      <Breadcrumb
        items={[{ href: "/", label: "Home" }, { label: "Alternatives" }]}
      />
      <Section className="border-b-0 md:py-14">
        <Container className="flex flex-col gap-6 px-6">
          <SectionHeader
            description={ALTERNATIVES_HUB.intro}
            headingLevel="h1"
            title={ALTERNATIVES_HUB.heading.title}
            titleMuted={ALTERNATIVES_HUB.heading.titleMuted}
          />
        </Container>
      </Section>
      <Section className="pt-0 md:pt-0">
        <Container className="px-6">
          {ALTERNATIVES.map((page) => (
            <article
              className="border-line grid items-start gap-5 border-t pt-10 md:grid-cols-[1fr_2fr] md:gap-16 md:pt-12"
              key={page.slug}
            >
              <h2 className="text-foreground text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[28px] md:leading-9">
                {page.name}
              </h2>
              <div className="flex flex-col items-start gap-4">
                <p className="text-muted-foreground max-w-[640px] text-[15px] leading-6">
                  {page.hub.summary.text}
                </p>
                {page.sources
                  .filter((source) => source.id === page.hub.summary.sources[0])
                  .map((source) => (
                    <p
                      className="text-subtle text-[12px] leading-[18px]"
                      key={source.id}
                    >
                      Source:{" "}
                      <a
                        className="hover:text-foreground underline underline-offset-2"
                        href={source.url}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {source.title}
                      </a>
                      , checked {formatCheckedOn(source.checkedOn)}.
                    </p>
                  ))}
                <Link
                  className={marketingButton("outline")}
                  href={`/alternatives/${page.slug}`}
                >
                  {page.hub.linkLabel}
                </Link>
              </div>
            </article>
          ))}
        </Container>
      </Section>
      <MarketingCta
        actions={[
          { href: DEPLOY_URL, label: "Self-hosting guide" },
          {
            external: true,
            href: GITHUB_URL,
            label: "View on GitHub",
          },
        ]}
        description={ALTERNATIVES_HUB_CTA.description}
        title={ALTERNATIVES_HUB_CTA.title}
        titleMuted={ALTERNATIVES_HUB_CTA.titleMuted}
      />
    </>
  );
}
