import { marketingButton } from "@/components/marketing/button-styles";

import { CursorIcon } from "./cursor-icon";
import { HOME_FINAL_CTA } from "./home-content";
import { DEPLOY_URL } from "./links";
import { MarketingImage } from "./marketing-image";
import { Shot } from "./shots";
import { GITHUB_URL } from "./site";

// Paper's closing band on the home page. It stays dark in both themes:
// .marketing-dark pins the dark palette, and the band shade follows the theme.
export function FinalCta() {
  return (
    <>
      <PhoneCta />
      <DesktopCta />
    </>
  );
}

// Paper's phone close: centered, in the page's own theme, with full-width buttons.
function PhoneCta() {
  return (
    <section
      aria-labelledby="marketing-cta-phone-heading"
      className="ring-line-strong mx-4 flex flex-col gap-5 rounded-3xl bg-(--panel) px-5 py-9 ring-1 ring-inset md:hidden"
    >
      <h2
        className="text-foreground flex flex-col text-center text-4xl leading-none font-medium tracking-[-0.01em]"
        id="marketing-cta-phone-heading"
      >
        <span>{HOME_FINAL_CTA.heading[0]}</span>
        <span className="text-subtle"> {HOME_FINAL_CTA.heading[1]}</span>
      </h2>
      <p className="text-muted-foreground text-center text-[15px] leading-6">
        {HOME_FINAL_CTA.phoneLede}
      </p>
      <div className="flex flex-col gap-2">
        <a className={marketingButton()} href={DEPLOY_URL}>
          <MarketingImage
            alt=""
            className="invert dark:invert-0"
            height={15}
            src="/marketing/logos/bordful.svg"
            width={15}
          />
          {HOME_FINAL_CTA.links.getStarted}
        </a>{" "}
        <a className={marketingButton("outline")} href="/jobs">
          <CursorIcon />
          {HOME_FINAL_CTA.links.demo}
        </a>
      </div>
    </section>
  );
}

function DesktopCta() {
  return (
    <section className="marketing-dark text-foreground ring-line-strong relative mx-10 mb-6 hidden h-[320px] overflow-hidden rounded-3xl bg-(--band) ring-1 [content-visibility:auto] ring-inset md:block">
      <div
        aria-hidden="true"
        className="marketing-cta-glow pointer-events-none absolute inset-0"
      />
      <div className="relative flex flex-col gap-[18px] px-10 py-[72px]">
        <h2 className="flex flex-col text-4xl leading-none font-medium tracking-[-0.01em] xl:text-[3.5rem]">
          <span>{HOME_FINAL_CTA.heading[0]}</span>
          <span className="text-foreground/42">
            {" "}
            {HOME_FINAL_CTA.heading[1]}
          </span>
        </h2>
        <div className="flex flex-row gap-1.5">
          <a className={marketingButton()} href={DEPLOY_URL}>
            <MarketingImage
              alt=""
              height={15}
              src="/marketing/logos/bordful.svg"
              width={15}
            />
            {HOME_FINAL_CTA.links.getStarted}
          </a>{" "}
          <a
            className={marketingButton(
              "outline",
              "text-foreground bg-white/5 hover:bg-white/10"
            )}
            href={GITHUB_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MarketingImage
              alt=""
              className="invert"
              height={15}
              src="/marketing/logos/github.svg"
              width={15}
            />
            {HOME_FINAL_CTA.links.github}
          </a>
        </div>
      </div>
      <Shot
        alt=""
        className="absolute top-14 left-[56%] hidden h-[319px] w-[560px] rounded-xl shadow-none lg:block xl:left-[60%]"
        name="boardDark"
      />
    </section>
  );
}
