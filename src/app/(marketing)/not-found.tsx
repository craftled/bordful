import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { AppLink as Link } from "@/components/app-link";

import { marketingButton } from "@/components/marketing/button-styles";
import { isMarketingEnabled } from "@/config/flags";

export async function generateMetadata(): Promise<Metadata> {
  await headers();

  if (!isMarketingEnabled()) {
    return {};
  }

  return {
    description: "That page is not on this site.",
    title: "Page not found",
  };
}

const LINKS = [
  {
    description: "Set up and configure your board.",
    href: "/docs",
    label: "Docs",
  },
  {
    description: "Boards built with Bordful.",
    href: "/showcase",
    label: "Showcase",
  },
] as const;

export function MarketingNotFound({ enabled }: { enabled: boolean }) {
  if (!enabled) {
    return (
      <main>
        <h1>Page not found</h1>
        <p>
          <Link href="/">Home</Link>
        </p>
      </main>
    );
  }

  return (
    <div className="grid gap-12 px-6 py-16 md:grid-cols-2 md:items-center md:gap-20 md:px-10 md:py-28">
      <div className="flex flex-col gap-5">
        <h1 className="text-[13px] font-medium">404</h1>
        <p className="text-4xl leading-none font-[550] tracking-[-0.02em] lg:text-[3.5rem]">
          Page not found.
        </p>
        <p className="text-muted-foreground text-[15px] leading-6">
          Sorry, we couldn&apos;t find the page you&apos;re looking for.
        </p>
        <div className="hidden gap-2 md:flex">
          <Link className={marketingButton()} href="/">
            Go Home
          </Link>
          <Link className={marketingButton("outline")} href="/docs">
            Read the docs
          </Link>
        </div>
        <Link
          className={marketingButton("default", "self-start md:hidden")}
          href="/"
        >
          Go to the homepage
        </Link>
      </div>
      <ul className="border-line divide-line divide-y border-y">
        {LINKS.map((link) => (
          <li key={link.href}>
            <Link
              className="group flex items-center justify-between gap-4 py-6"
              href={link.href}
            >
              <span className="flex flex-col gap-1">
                <span className="font-medium underline-offset-4 group-hover:underline">
                  {link.label}
                </span>
                <span className="text-muted-foreground text-[15px] leading-6">
                  {link.description}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="size-4" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function NotFound() {
  return <MarketingNotFound enabled={isMarketingEnabled()} />;
}
