import type { Metadata } from "next";
import { notFound } from "next/navigation";

import {
  DOCS_REPO_BASE,
  DOCS_SLUGS,
  docLastUpdated,
  docSummary,
  docTitle,
  formatDocDate,
  listDocs,
  readDoc,
} from "@/components/marketing/docs-content";
import { DocsFrame, DocsPager } from "@/components/marketing/docs-layout";
import {
  DocsLede,
  DocsMarkdown,
  extractHeadings,
} from "@/components/marketing/docs-markdown";
import { DocsPageActions } from "@/components/marketing/docs-page-actions";
import { DocsPopover } from "@/components/marketing/docs-popover";
import { marketingPageMetadata } from "@/components/marketing/metadata";
import { GITHUB_URL } from "@/components/marketing/site";
import { assertMarketingEnabled } from "@/config/marketing-guard";
import { resolveServerUrl } from "@/config/server-url";
import { docsMarkdownPath } from "@/lib/docs/agent-docs-paths";

export const dynamicParams = false;

export function generateStaticParams() {
  return DOCS_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const source = readDoc(slug);
  if (!source) {
    return {};
  }
  return marketingPageMetadata({
    description: docSummary(source),
    markdownPath: docsMarkdownPath(slug),
    path: `/docs/${slug}`,
    title: `${docTitle(source, slug)} | Docs`,
  });
}

export default async function DocPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  assertMarketingEnabled();
  const { slug } = await params;
  const source = readDoc(slug);
  if (!source) {
    notFound();
  }

  const entries = listDocs();
  const index = DOCS_SLUGS.indexOf(slug);
  const title = docTitle(source, slug);
  const prev = index > 0 ? entries[index - 1] : undefined;
  const next = entries[index + 1];
  const updated = docLastUpdated(slug);

  return (
    <DocsFrame
      active={slug}
      editHref={`${GITHUB_URL}/edit/main/docs/${slug}.md`}
      entries={entries}
      headings={extractHeadings(source)}
    >
      <header className="flex flex-col gap-3">
        <h1 className="text-[28px] leading-9 font-medium tracking-[-0.01em] md:text-4xl md:leading-[44px]">
          {title}
        </h1>
        <DocsLede repoBase={DOCS_REPO_BASE} source={source} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {updated ? (
            <p className="text-subtle text-[12px] leading-4 md:leading-[17px]">
              Last updated{" "}
              <time dateTime={updated}>{formatDocDate(updated)}</time>
            </p>
          ) : (
            <span />
          )}
          <DocsPopover label="Page actions">
            <DocsPageActions
              compact
              mdPath={docsMarkdownPath(slug)}
              mdUrl={`${resolveServerUrl()}${docsMarkdownPath(slug)}`}
            />
          </DocsPopover>
        </div>
      </header>
      <DocsMarkdown
        repoBase={DOCS_REPO_BASE}
        skipLede
        skipTitle
        source={source}
      />
      <DocsPager
        next={
          next ? { href: `/docs/${next.slug}`, label: next.title } : undefined
        }
        previous={
          prev
            ? { href: `/docs/${prev.slug}`, label: prev.title }
            : { href: "/docs", label: "Overview" }
        }
      />
    </DocsFrame>
  );
}
