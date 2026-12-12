import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  Bell,
  CreditCard,
  FileText,
  Palette,
  Rocket,
  Rss,
  Settings2,
  SlidersHorizontal,
} from "lucide-react";
import type { Metadata } from "next";
import { AppLink as Link } from "@/components/app-link";
import { Container } from "@/components/marketing/container";
import {
  DOCS_GROUPS,
  DOCS_OVERVIEW,
  firstSentence,
  listDocs,
} from "@/components/marketing/docs-content";
import { DocsPageActions } from "@/components/marketing/docs-page-actions";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { GITHUB_URL } from "@/components/marketing/site";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { resolveServerUrl } from "@/config/server-url";
import { docsMarkdownPath, LLMS_TXT_PATH } from "@/lib/docs/agent-docs-paths";

export const metadata: Metadata = marketingPageMetadata({
  description: DOCS_OVERVIEW.description,
  markdownPath: docsMarkdownPath(null),
  path: "/docs",
  title: "Docs",
});

const ICONS: Record<string, LucideIcon> = {
  alerts: Bell,
  bordfeed: Rss,
  configuration: Settings2,
  customization: SlidersHorizontal,
  deploy: Rocket,
  "post-a-job": CreditCard,
  theming: Palette,
};

export default function DocsHomePage() {
  assertMarketingEnabled();
  const entries = listDocs();

  const mdPath = docsMarkdownPath(null);

  return (
    <Container className="px-6 pb-14 md:pb-24">
      <header className="flex flex-col gap-3 py-8 md:py-16">
        <h1 className="text-[28px] leading-9 font-medium tracking-[-0.01em] md:text-4xl md:leading-[44px]">
          {DOCS_OVERVIEW.title}
        </h1>
        <p className="text-muted-foreground text-[15px] leading-6 text-balance">
          {DOCS_OVERVIEW.lede}
        </p>
      </header>
      <nav aria-label="Documentation">
        {DOCS_GROUPS.map((group) => (
          <section className={sectionClass} key={group.title}>
            <h2 className={headingClass}>{group.title}</h2>
            <ul className="divide-line -my-5 divide-y">
              {entries
                .filter(({ slug }) => group.slugs.includes(slug))
                .map((entry) => {
                  const Icon = ICONS[entry.slug] ?? FileText;
                  return (
                    <li key={entry.slug}>
                      <Link
                        className="group flex items-start gap-4 rounded-sm py-5"
                        href={`/docs/${entry.slug}`}
                      >
                        <Icon
                          aria-hidden="true"
                          className="mt-0.5 size-5 shrink-0"
                          strokeWidth={1.5}
                        />
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span className="leading-6 font-medium underline-offset-4 group-hover:underline">
                            {entry.title}
                          </span>
                          <span className="text-muted-foreground text-[15px] leading-6">
                            {firstSentence(entry.summary)}
                          </span>
                        </span>
                        <ArrowRight
                          aria-hidden="true"
                          className="text-muted-foreground group-hover:text-foreground mt-1 size-4 shrink-0"
                        />
                      </Link>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))}
      </nav>
      <section className={sectionClass}>
        <h2 className={headingClass}>For agents</h2>
        <div className="flex flex-col gap-4">
          <DocsPageActions
            mdPath={mdPath}
            mdUrl={`${resolveServerUrl()}${mdPath}`}
          />
          <div className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-2 text-[13px] leading-5">
            <a
              className="hover:text-foreground underline-offset-4 hover:underline"
              href={LLMS_TXT_PATH}
            >
              llms.txt
            </a>
            <a
              className="hover:text-foreground underline-offset-4 hover:underline"
              href={mdPath}
            >
              View as Markdown
            </a>
          </div>
        </div>
      </section>
      <div className="border-line border-t pt-5 text-[13px]">
        <a
          className="text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
          href={`${GITHUB_URL}/edit/main/src/app/(marketing)/docs/page.tsx`}
          rel="noopener noreferrer"
          target="_blank"
        >
          Edit this page on GitHub <span aria-hidden="true">↗</span>
        </a>
      </div>
    </Container>
  );
}

const sectionClass =
  "border-line grid gap-7 border-t py-8 md:grid-cols-[1fr_2fr] md:gap-16 md:py-12 lg:gap-20";
const headingClass =
  "text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[28px] md:leading-9";
