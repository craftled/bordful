import type { Metadata } from "next";
import { headers } from "next/headers";
import { Container } from "@/components/marketing/container";
import { JsonLd } from "@/components/marketing/json-ld";
import { ABOUT_CONTENT } from "@/components/marketing/legal-content";
import { MarketingImage } from "@/components/marketing/marketing-image";
import { marketingPageMetadata } from "@/components/marketing/metadata";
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

function BrandDrawing() {
  return (
    <div
      aria-hidden="true"
      className="brand-drawing bg-muted relative grid aspect-[2/1] place-items-center overflow-hidden rounded-lg lg:aspect-[1.4]"
    >
      <div className="border-foreground/25 absolute grid aspect-square h-[52%] place-items-center border border-dashed">
        <div className="border-foreground/20 absolute size-[141.42%] rounded-full border" />
        <div className="border-foreground/20 absolute w-[600%] -rotate-45 border-t" />
        <div className="border-foreground/20 absolute h-[300%] border-l" />
        <div className="border-foreground/20 absolute w-[500%] border-t" />
        <MarketingImage
          alt=""
          className="marketing-mono absolute size-full"
          height={400}
          src="/marketing/logos/bordful.svg"
          width={400}
        />
      </div>
    </div>
  );
}

const row =
  "border-line grid gap-5 border-t py-8 md:grid-cols-[1fr_2fr] md:gap-16 md:py-12 lg:gap-20";
const label =
  "text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[28px] md:leading-9";

export default async function AboutPage() {
  assertMarketingEnabled();
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <>
      <JsonLd data={aboutSoftwareJsonLd(resolveServerUrl())} nonce={nonce} />
      <Container className="px-6 pb-8 md:pb-16">
        <header className="grid items-center gap-8 py-10 md:py-16 lg:grid-cols-[1.6fr_1fr] lg:gap-10 xl:gap-14">
          <SectionHeader
            eyebrow={eyebrow}
            headingLevel="h1"
            title={heading[0]}
            titleMuted={heading[1]}
          />
          <BrandDrawing />
        </header>
        <section className={row}>
          <h2 className={label}>Bordful</h2>
          <div className="flex max-w-[660px] flex-col gap-4 text-[15px] leading-6">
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
        </section>
        {cards.map((card) => (
          <section className={row} key={card.title}>
            <h2 className={label}>{card.title}</h2>
            {card.links ? (
              <ul className="flex flex-wrap gap-x-6 gap-y-3">
                {card.links.map((link) => (
                  <li key={link.href}>
                    <a
                      className="text-[15px] underline-offset-4 hover:underline"
                      href={link.href}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {link.label} <span aria-hidden="true">↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="max-w-[660px] text-[15px] leading-6">
                <LegalParts parts={card.parts ?? []} />
              </p>
            )}
          </section>
        ))}
      </Container>
    </>
  );
}
