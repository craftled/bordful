import { AppLink as Link } from "@/components/app-link";
import { marketingButton } from "@/components/marketing/button-styles";
import { ThemeToggle } from "@/components/theme/theme-toggle";

import { DEPLOY_URL } from "./links";
import { MarketingHotkeys } from "./marketing-hotkeys";
import { MarketingImage } from "./marketing-image";
import { MarketingNavLinks } from "./marketing-nav-links";
import { MARKETING_HEADER_LINKS } from "./nav-links";
import { GITHUB_URL } from "./site";

export function MarketingLogo() {
  return (
    <Link className="flex w-fit items-center gap-[5px] rounded-sm" href="/">
      <MarketingImage
        alt=""
        className="marketing-mono size-[18px]"
        height={18}
        src="/marketing/logos/bordful.svg"
        width={18}
      />
      <span className="text-foreground text-[18px] leading-5 font-semibold tracking-[-0.01em]">
        Bordful
      </span>
    </Link>
  );
}

function MenuIcon() {
  return (
    <svg aria-hidden="true" className="size-4" fill="none" viewBox="0 0 24 24">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth={1.8}
      />
    </svg>
  );
}

export function MarketingHeader() {
  return (
    <header
      className="dark:bg-background/90 bg-background sticky top-0 z-50 dark:backdrop-blur-xl"
      data-testid="marketing-header"
    >
      <MarketingHotkeys />
      <div className="mx-auto flex h-14 w-full max-w-[1200px] items-center justify-between px-4 md:h-16 md:px-10">
        <div className="flex items-center gap-8">
          <MarketingLogo />
          <nav aria-label="Primary" className="hidden lg:block">
            <MarketingNavLinks items={MARKETING_HEADER_LINKS} />
          </nav>
        </div>
        <div className="flex items-center gap-2 lg:gap-1.5">
          <ThemeToggle className="size-9 rounded-full lg:size-7" />
          <a
            aria-keyshortcuts="G"
            className={marketingButton(
              "outline",
              "hidden h-7 gap-1.5 px-2.5 sm:h-7 lg:inline-flex"
            )}
            href={GITHUB_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MarketingImage
              alt=""
              className="marketing-mono"
              height={15}
              src="/marketing/logos/github.svg"
              width={15}
            />
            GitHub
          </a>
          <Link
            aria-keyshortcuts="D"
            className={marketingButton(
              "default",
              "marketing-deploy h-9 sm:h-9 lg:h-7 lg:px-2.5"
            )}
            href={DEPLOY_URL}
          >
            Self-host
          </Link>
          <details className="relative lg:hidden">
            <summary className="bg-card ring-line-strong text-foreground flex size-9 cursor-pointer items-center justify-center rounded-full ring-1">
              <MenuIcon />
              <span className="sr-only">Menu</span>
            </summary>
            <div className="bg-card ring-line-strong absolute right-0 mt-2 w-64 rounded-xl p-4 shadow-(--shadow-panel) ring-1">
              <nav aria-label="Mobile">
                {/* A full load closes this disclosure. Client navigation leaves it open. */}
                <MarketingNavLinks items={MARKETING_HEADER_LINKS} native />
              </nav>
              <div className="border-line mt-3 flex flex-col gap-2 border-t pt-4">
                <Link
                  className={marketingButton("outline", "w-full sm:h-10")}
                  href="/jobs"
                >
                  Live demo
                </Link>
                <a
                  className={marketingButton("outline", "w-full sm:h-10")}
                  href={GITHUB_URL}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <MarketingImage
                    alt=""
                    className="marketing-mono"
                    height={15}
                    src="/marketing/logos/github.svg"
                    width={15}
                  />
                  GitHub
                </a>
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
