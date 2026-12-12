import type { Metadata } from "next";
import {
  changelogDateLabel,
  changelogEntries,
} from "@/components/marketing/changelog-entries";
import { Container } from "@/components/marketing/container";
import { MarketingImage } from "@/components/marketing/marketing-image";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { ThemedImage } from "@/components/marketing/shots";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { markdownPathFor } from "@/lib/docs/agent-docs-paths";
import { agentPageDescription } from "@/lib/docs/agent-pages";
import { CopyReleaseLink } from "./copy-release-link";

export const metadata: Metadata = marketingPageMetadata({
  description: agentPageDescription("/changelog"),
  markdownPath: markdownPathFor("/changelog"),
  path: "/changelog",
  title: "Changelog",
});

export default function ChangelogPage() {
  assertMarketingEnabled();

  return (
    <Container className="px-6 pb-14 md:pb-24">
      <h1 className="py-8 text-[28px] leading-9 font-medium tracking-[-0.01em] md:py-16 md:text-4xl md:leading-[44px]">
        Changelog
      </h1>
      {changelogEntries.map((entry) => {
        const id = `v${entry.version}`;
        const date = changelogDateLabel(entry);
        return (
          <article
            className="border-line scroll-mt-16 border-t pb-16 last:pb-0 md:pb-24"
            id={id}
            key={id}
          >
            <div className="text-muted-foreground flex h-[52px] items-center justify-between text-[13px] leading-5">
              {entry.date ? (
                <time dateTime={entry.date}>{date}</time>
              ) : (
                <span>{date}</span>
              )}
              <CopyReleaseLink id={id} />
            </div>
            <div className="mt-6 grid gap-10 md:mt-12 md:grid-cols-2 md:gap-16 lg:gap-20">
              <div className="self-start md:sticky md:top-24">
                <h2 className="text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[28px] md:leading-9">
                  <a
                    className="underline-offset-4 hover:underline"
                    href={`#${id}`}
                  >
                    {entry.title}
                  </a>
                </h2>
                <div className="mt-10 hidden items-center gap-2.5 text-[13px] leading-5 md:flex">
                  <MarketingImage
                    alt=""
                    className="marketing-mono"
                    height={32}
                    src="/marketing/logos/craftled.svg"
                    width={32}
                  />
                  <div>
                    <p className="font-medium">Craftled</p>
                    <p className="text-muted-foreground">{id}</p>
                  </div>
                </div>
              </div>
              <div className="min-w-0 text-[15px] leading-6">
                {entry.preview ? (
                  <div className="bg-muted ring-line-strong mb-10 aspect-[1.9] overflow-hidden rounded-lg px-[7%] pt-[6%] ring-1 ring-inset">
                    <ThemedImage
                      alt="Bordful job board with search, filters and sample listings"
                      className="ring-line h-auto w-full rounded-md shadow-(--shadow-panel) ring-1"
                      name="boardLight"
                    />
                  </div>
                ) : null}
                {entry.paragraphs.map((text) => (
                  <p className="mt-6 first:mt-0" key={text}>
                    {text}
                  </p>
                ))}
                {entry.link ? (
                  <a
                    className="mt-4 inline-block text-[13px] font-medium underline-offset-4 hover:underline"
                    href={entry.link.href}
                  >
                    {entry.link.label}
                  </a>
                ) : null}
              </div>
            </div>
          </article>
        );
      })}
    </Container>
  );
}
