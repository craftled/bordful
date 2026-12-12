import { AppLink as Link } from "@/components/app-link";
import { cn } from "@/lib/utils";

import { Container } from "./container";
import { MarketingImage } from "./marketing-image";
import type { MarketingLink } from "./nav-links";
import { MARKETING_FOOTER_COLUMNS } from "./nav-links";

const linkClass =
  "inline-flex min-h-8 items-center gap-1.5 rounded-sm text-[#696a76] transition-colors hover:text-foreground dark:text-[#a1a1aa]";

function FooterLink({ item }: { item: MarketingLink }) {
  if (item.href.startsWith("/") && item.href !== "/llms.txt") {
    return (
      <Link className={linkClass} href={item.href}>
        {item.label}
      </Link>
    );
  }

  return (
    <a
      className={linkClass}
      href={item.href}
      rel="noopener noreferrer"
      target="_blank"
    >
      {item.label}
    </a>
  );
}

export function MarketingFooter({ className }: { className?: string }) {
  return (
    <footer
      className={cn(
        "border-line mt-10 border-t text-[13px] leading-5",
        className
      )}
      data-testid="marketing-footer"
    >
      <Container className="grid grid-cols-2 gap-x-8 gap-y-10 px-6 pt-16 pb-10 sm:grid-cols-3 lg:grid-cols-7 lg:gap-x-6 lg:gap-y-16">
        <Link
          aria-label="Bordful home"
          className="hidden size-[22px] rounded-sm lg:block"
          href="/"
        >
          <MarketingImage
            alt=""
            className="marketing-mono"
            height={22}
            src="/marketing/logos/bordful.svg"
            width={22}
          />
        </Link>
        {MARKETING_FOOTER_COLUMNS.map((column) => (
          <nav aria-label={column.title} key={column.title}>
            <h2 className="mb-2.5 leading-[22px] font-medium">
              {column.title}
            </h2>
            <ul className="flex flex-col">
              {column.items.map((item) => (
                <li key={item.href}>
                  <FooterLink item={item} />
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div className="border-line text-subtle col-span-full -mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t pt-5 text-xs lg:-mt-8 lg:pt-8">
          <span>© {new Date().getFullYear()} Bordful</span>
          <span className="inline-flex items-center gap-1">
            Built by
            <a
              className="text-foreground inline-flex items-center gap-1 rounded-sm font-medium hover:underline"
              href="https://craftled.com/"
              rel="noopener noreferrer"
              target="_blank"
            >
              <MarketingImage
                alt=""
                className="marketing-mono"
                height={15}
                src="/marketing/logos/craftled.svg"
                width={15}
              />
              Craftled
            </a>
          </span>
          <span>Standing on the shoulders of giants.</span>
        </div>
      </Container>
    </footer>
  );
}
