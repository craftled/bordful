import { AppLink as Link } from "@/components/app-link";
import { DocsPopover } from "@/components/marketing/docs-popover";
import { cn } from "@/lib/utils";

const PAGES = [
  { href: "/terms", id: "terms", label: "Terms of Service" },
  { href: "/privacy", id: "privacy", label: "Privacy Policy" },
] as const;

export type LegalPageId = (typeof PAGES)[number]["id"];

function itemClass(active: boolean): string {
  return cn(
    "flex min-h-10 items-center rounded-md px-2 py-1 text-[13px] leading-[19px]",
    active
      ? "bg-surface-sub text-foreground font-medium"
      : "text-muted-foreground hover:text-foreground"
  );
}

export function LegalMobileBar({
  current,
  sections,
}: {
  current: LegalPageId;
  sections: { id: string; label: string }[];
}) {
  return (
    <nav
      aria-label="Legal navigation"
      className="bg-background border-line sticky top-14 z-40 flex justify-between border-b px-6 py-2 md:top-16 md:px-10 lg:hidden"
      data-markdown-ignore
      data-testid="legal-mobile-bar"
    >
      <DocsPopover label="Legal" start>
        {PAGES.map((entry) => (
          <Link
            aria-current={entry.id === current ? "page" : undefined}
            className={itemClass(entry.id === current)}
            href={entry.href}
            key={entry.id}
          >
            {entry.label}
          </Link>
        ))}
      </DocsPopover>
      <DocsPopover label="On this page">
        {sections.map((section) => (
          <a
            className={itemClass(false)}
            href={`#${section.id}`}
            key={section.id}
          >
            {section.label}
          </a>
        ))}
      </DocsPopover>
    </nav>
  );
}
