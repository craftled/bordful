import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { Container } from "@/components/marketing/container";
import { JsonLd } from "@/components/marketing/json-ld";
import type { LegalPart } from "@/components/marketing/legal-content";
import { ABOUT_CONTENT } from "@/components/marketing/legal-content";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { Section } from "@/components/marketing/section";
import { SectionHeader } from "@/components/marketing/section-header";
import { GITHUB_URL } from "@/components/marketing/site";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { resolveServerUrl } from "@/config/server-url";
import { markdownPathFor } from "@/lib/docs/agent-docs-paths";
import { agentPageDescription } from "@/lib/docs/agent-pages";

import { LegalParts } from "../_components/legal-parts";

const { cards, eyebrow, heading, paragraphs } = ABOUT_CONTENT;

export const metadata: Metadata = marketingPageMetadata({
  description: agentPageDescription("/about"),
  markdownPath: markdownPathFor("/about"),
  path: "/about",
  title: "About",
});

const CRAFTLED_URL = "https://craftled.com";
const MIT_LICENSE_URL = "https://opensource.org/license/mit";
function aboutSoftwareJsonLd(siteUrl: string) {
  const origin = siteUrl.endsWith("/") ? siteUrl.slice(0, -1) : siteUrl;

  return {
    "@context": "https://schema.org",
    "@id": `${origin}/about#software-application`,
    "@type": "SoftwareApplication",
    applicationCategory: "BusinessApplication",
    author: {
      "@type": "Organization",
      name: "Craftled",
      url: CRAFTLED_URL,
    },
    description:
      "MIT-licensed open-source job board software built with Next.js by Craftled.",
    license: MIT_LICENSE_URL,
    name: "Bordful",
    offers: {
      "@type": "Offer",
      price: 0,
      priceCurrency: "USD",
      url: GITHUB_URL,
    },
    operatingSystem: "Linux",
    sameAs: [GITHUB_URL],
    url: `${origin}/about`,
  };
}

function AboutCard({ card }: { card: (typeof cards)[number] }) {
  return (
    <section
      className="bg-card ring-line flex flex-col gap-2 rounded-xl p-[22px] ring-1"
      key={card.title}
    >
      <h2 className="text-foreground text-[16px] leading-5 font-medium">
        {card.title}
      </h2>
      {card.title === "Elsewhere" ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-2 text-[14px] leading-[18px]">
          {card.links?.map((link) => (
            <li key={link.href}>
              <a
                className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                href={link.href}
                rel="noopener noreferrer"
                target="_blank"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground text-[14px] leading-[18px]">
          <LegalParts parts={card.parts as readonly LegalPart[]} />
        </p>
      )}
    </section>
  );
}

export default async function AboutPage() {
  assertMarketingEnabled();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <>
      <JsonLd data={aboutSoftwareJsonLd(resolveServerUrl())} nonce={nonce} />
      <Section className="md:py-14">
        <Container>
          <SectionHeader
            eyebrow={eyebrow}
            headingLevel="h1"
            title={heading[0]}
            titleMuted={heading[1]}
          />
        </Container>
      </Section>
      <Section className="md:py-14">
        <Container className="flex flex-col gap-8 md:px-10">
          <div className="text-muted-foreground max-w-2xl space-y-4 text-[14px] leading-[22px]">
            {paragraphs.map((paragraph) => (
              <p
                key={paragraph
                  .map((part) => (typeof part === "string" ? part : part.href))
                  .join("")}
              >
                <LegalParts parts={paragraph} />
              </p>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {cards.map(
              (card): ReactNode => (
                <AboutCard card={card} key={card.title} />
              )
            )}
          </div>
        </Container>
      </Section>
    </>
  );
}
