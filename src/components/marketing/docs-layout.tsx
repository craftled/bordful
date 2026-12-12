import { ArrowLeft, ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { AppLink as Link } from "@/components/app-link";
import { docsMarkdownPath, LLMS_TXT_PATH } from "@/lib/docs/agent-docs-paths";
import { cn } from "@/lib/utils";
import type { DocsEntry } from "./docs-content";
import { DOCS_GROUPS } from "./docs-content";
import type { DocsHeading } from "./docs-markdown";
import { DocsPopover } from "./docs-popover";
import { DocsSectionNav } from "./docs-section-nav";

function itemClass(active: boolean): string {
  return cn(
    "flex min-h-9 items-center rounded-md px-2 py-1 text-[13px] leading-5 lg:min-h-8 pointer-coarse:min-h-11",
    active
      ? "bg-tag text-foreground font-medium"
      : "text-muted-foreground hover:text-foreground hover:bg-muted"
  );
}

function GroupLabel({ children }: { children: ReactNode }) {
  return (
    <p className="text-foreground px-2 pt-5 pb-1 text-[13px] leading-5 font-medium">
      {children}
    </p>
  );
}

// The agent links shared by the sidebar and the mobile nav. Plain <a>: these
// are not App Router pages.
function AgentLinks({ active }: { active: string }) {
  return (
    <>
      <GroupLabel>For agents</GroupLabel>
      <a className={itemClass(false)} href={LLMS_TXT_PATH}>
        llms.txt
      </a>
      <a
        className={itemClass(false)}
        href={docsMarkdownPath(active === "" ? null : active)}
      >
        View as Markdown
      </a>
    </>
  );
}

export function DocsSidebar({
  active,
  entries,
}: {
  active: string;
  entries: DocsEntry[];
}) {
  return (
    <nav
      aria-label="Documentation"
      className="sticky top-24 -mt-5 hidden max-h-[calc(100dvh-7rem)] w-48 shrink-0 self-start overflow-y-auto lg:block"
    >
      <GuideLinks active={active} entries={entries} />
    </nav>
  );
}

function GuideLinks({
  active,
  entries,
}: {
  active: string;
  entries: DocsEntry[];
}) {
  const byslug = new Map(entries.map((entry) => [entry.slug, entry]));

  return (
    <>
      {DOCS_GROUPS.map((group, groupIndex) => (
        <div className="flex flex-col gap-0.5" key={group.title}>
          <GroupLabel>{group.title}</GroupLabel>
          {groupIndex === 0 ? (
            <Link
              aria-current={active === "" ? "page" : undefined}
              className={itemClass(active === "")}
              href="/docs"
            >
              Overview
            </Link>
          ) : null}
          {group.slugs.map((slug) => (
            <Link
              aria-current={active === slug ? "page" : undefined}
              className={itemClass(active === slug)}
              href={`/docs/${slug}`}
              key={slug}
            >
              {byslug.get(slug)?.title ?? slug}
            </Link>
          ))}
        </div>
      ))}
      <AgentLinks active={active} />
    </>
  );
}

function DocsMobileNav({
  active,
  entries,
  headings,
}: {
  active: string;
  entries: DocsEntry[];
  headings: DocsHeading[];
}) {
  const toc = headings.filter((heading) => heading.level === 2);
  return (
    <nav
      aria-label="Guide navigation"
      className="border-line flex items-center justify-between border-b pb-2 lg:justify-end xl:hidden"
    >
      <div className="lg:hidden">
        <DocsPopover label="All guides" start>
          <GuideLinks active={active} entries={entries} />
        </DocsPopover>
      </div>
      {toc.length > 0 && (
        <DocsPopover label="On this page">
          {toc.map((heading) => (
            <a
              className={itemClass(false)}
              href={`#${heading.id}`}
              key={heading.id}
            >
              {heading.text}
            </a>
          ))}
        </DocsPopover>
      )}
    </nav>
  );
}

export function DocsToc({ headings }: { headings: DocsHeading[] }) {
  const items = headings
    .filter((heading) => heading.level === 2)
    .map((heading) => ({ id: heading.id, label: heading.text }));
  if (items.length === 0) {
    return null;
  }

  return <DocsSectionNav items={items} variant="docs" />;
}

export function DocsFrame({
  active,
  children,
  editHref,
  entries,
  headings = [],
}: {
  active: string;
  children: ReactNode;
  editHref: string;
  entries: DocsEntry[];
  headings?: DocsHeading[];
}) {
  return (
    <div className="flex gap-12 px-6 pt-3 pb-14 md:px-10 md:pb-24 lg:pt-12 xl:gap-10">
      <DocsSidebar active={active} entries={entries} />
      <article className="mx-auto flex max-w-[680px] min-w-0 flex-1 flex-col gap-7">
        <DocsMobileNav active={active} entries={entries} headings={headings} />
        {children}
        <a
          className="text-muted-foreground hover:text-foreground self-start text-[13px] underline-offset-4 hover:underline"
          href={editHref}
          rel="noopener noreferrer"
          target="_blank"
        >
          Edit this page on GitHub <span aria-hidden="true">↗</span>
        </a>
      </article>
      <DocsToc headings={headings} />
    </div>
  );
}

export function DocsPager({
  next,
  previous,
}: {
  next?: { href: string; label: string };
  previous?: { href: string; label: string };
}) {
  const card = "group flex flex-col gap-1 rounded-sm py-2";

  return (
    <div
      className="border-line mt-5 flex flex-wrap justify-between gap-3 border-t pt-5"
      data-markdown-ignore=""
    >
      {previous ? (
        <Link className={card} href={previous.href}>
          <span className="text-muted-foreground flex items-center gap-1.5 text-[13px] leading-5">
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Previous
          </span>
          <span className="text-foreground text-[15px] leading-6 font-medium underline-offset-4 group-hover:underline">
            {previous.label}
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next ? (
        <Link className={cn(card, "items-end text-right")} href={next.href}>
          <span className="text-muted-foreground flex items-center gap-1.5 text-[13px] leading-5">
            Next
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </span>
          <span className="text-foreground text-[15px] leading-6 font-medium underline-offset-4 group-hover:underline">
            {next.label}
          </span>
        </Link>
      ) : null}
    </div>
  );
}
