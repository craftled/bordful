import { Container } from "@/components/marketing/container";
import { DocsSectionNav } from "@/components/marketing/docs-section-nav";
import type {
  LegalPageContent,
  LegalPart,
} from "@/components/marketing/legal-content";
import type { LegalPageId } from "./legal-mobile-bar";
import { LegalMobileBar } from "./legal-mobile-bar";
import { LegalParts } from "./legal-parts";

function slugify(value: string): string {
  return value.toLowerCase().replaceAll(/[^a-z0-9]+/gu, "-");
}

function partsKey(parts: readonly LegalPart[]): string {
  return parts
    .map((part) => (typeof part === "string" ? part : part.href))
    .join("");
}

export function LegalPage({
  content,
  current,
}: {
  content: LegalPageContent;
  current: LegalPageId;
}) {
  const { blocks, heading, lastUpdated, lede } = content;

  const navItems = blocks.map((block) => ({
    id: slugify(block.title),
    label: block.title,
  }));

  return (
    <>
      <LegalMobileBar current={current} sections={navItems} />
      <Container className="px-6 py-8 md:px-10 md:py-16">
        <header className="flex w-full flex-col gap-3">
          <h1 className="text-foreground text-[28px] leading-9 font-medium tracking-[-0.01em] md:text-4xl md:leading-[44px]">
            {heading}
          </h1>
          <div className="space-y-1">
            <p className="text-muted-foreground text-[15px] leading-6">
              {lede}
            </p>
            <p className="text-subtle text-[13px] leading-5">
              Last updated: {lastUpdated}
            </p>
          </div>
        </header>
      </Container>
      <div className="border-line border-t">
        <Container className="px-6 md:px-10">
          <div className="flex flex-col gap-12 pt-8 pb-14 md:py-16 lg:flex-row lg:gap-20">
            <div className="hidden shrink-0 lg:flex">
              <DocsSectionNav items={navItems} />
            </div>
            <article className="flex w-full max-w-[680px] flex-col gap-10 md:gap-12">
              {blocks.map((block, index) => (
                <section
                  aria-labelledby={`${slugify(block.title)}-heading`}
                  className="scroll-mt-32 space-y-4 lg:scroll-mt-24"
                  id={slugify(block.title)}
                  key={block.title}
                >
                  <h2
                    className="text-foreground text-2xl leading-8 font-medium tracking-[-0.01em]"
                    id={`${slugify(block.title)}-heading`}
                  >
                    {index + 1}. {block.title}
                  </h2>
                  <div className="text-muted-foreground space-y-4 text-[15px] leading-6">
                    {block.paragraphs.map((paragraph) => (
                      <p key={partsKey(paragraph)}>
                        <LegalParts
                          linkClassName="text-foreground underline underline-offset-4"
                          parts={paragraph}
                        />
                      </p>
                    ))}
                    {block.bullets ? (
                      <ul className="ml-4 space-y-2">
                        {block.bullets.map((bullet) => (
                          <li className="flex gap-2.5" key={partsKey(bullet)}>
                            <span className="text-subtle" data-markdown-ignore>
                              •
                            </span>
                            <span>
                              <LegalParts
                                linkClassName="text-foreground underline underline-offset-4"
                                parts={bullet}
                              />
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </section>
              ))}
            </article>
          </div>
        </Container>
      </div>
    </>
  );
}
