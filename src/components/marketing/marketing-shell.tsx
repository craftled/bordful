import type { ReactNode } from "react";

import { MAIN_CONTENT_ID, SkipLink } from "@/components/skip-link";
import { cn } from "@/lib/utils";

import { marketingFontVariables } from "./fonts";
import { MarketingFooter } from "./marketing-footer";
import { MarketingHeader } from "./marketing-header";

import "./marketing.css";

export function MarketingShell({
  children,
  className,
  testId,
}: {
  children: ReactNode;
  className?: string;
  testId?: string;
}) {
  return (
    <div
      className={cn(
        marketingFontVariables,
        "bordful-marketing bg-background text-foreground flex min-h-screen flex-col antialiased",
        className
      )}
      data-testid={testId}
    >
      <SkipLink />
      <MarketingHeader />
      <div className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col">
        <main className="flex-1" id={MAIN_CONTENT_ID}>
          {children}
        </main>
      </div>
      <MarketingFooter />
    </div>
  );
}
