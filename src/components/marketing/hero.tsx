import { BadgeCheck, ChevronRight } from "lucide-react";

import { AppLink as Link } from "@/components/app-link";

import { marketingButton } from "@/components/marketing/button-styles";

import { Container } from "./container";
import { CopyAgentInstructions } from "./copy-agent-instructions";
import { CursorIcon } from "./cursor-icon";
import { HOME_HERO, HOME_REASSURANCE } from "./home-content";
import { DEPLOY_URL } from "./links";
import { MarketingImage } from "./marketing-image";
import { Section } from "./section";
import { PhoneShot, ThemedImage } from "./shots";

export function Hero() {
  const [brand, intro, license, description] = HOME_HERO.lede;
  return (
    <>
      <Section className="border-b-0 pb-6 md:pb-10" padding="hero">
        <Container className="flex flex-col gap-5">
          <Link
            className="bg-card ring-line-strong inline-flex h-6 items-center gap-2 self-start rounded-full pr-1.5 pl-[3px] ring-1 ring-inset"
            data-markdown-ignore
            href="/changelog"
          >
            <span className="bg-primary text-primary-foreground rounded-full px-[7px] py-px text-[0.6875rem] leading-[1.35] font-semibold">
              {HOME_HERO.release}
            </span>
            <span className="text-muted-foreground inline-flex items-center gap-0.5 text-xs font-medium">
              What’s new{" "}
              <ChevronRight aria-hidden="true" className="size-3.5 shrink-0" />
            </span>
          </Link>
          <h1 className="flex flex-col text-4xl leading-none font-[550] tracking-[-0.02em] text-balance lg:text-[3.5rem]">
            <span className="text-foreground">{HOME_HERO.heading[0]}</span>
            <span className="text-foreground/60"> {HOME_HERO.heading[1]}</span>
          </h1>
          <p className="text-muted-foreground max-w-[620px] text-[15px] leading-6 text-balance">
            <strong className="text-foreground font-semibold whitespace-nowrap">
              <MarketingImage
                alt=""
                className="marketing-mono mr-[0.3em] inline-block size-[1em] align-[-0.12em]"
                height={18}
                src="/marketing/logos/bordful.svg"
                width={18}
              />
              {brand}
            </strong>{" "}
            {intro}{" "}
            <a
              className="text-foreground font-medium whitespace-nowrap underline-offset-4 hover:underline"
              href={HOME_HERO.licenseUrl}
            >
              <BadgeCheck
                aria-hidden="true"
                className="mr-1 inline-block size-[1.4em] fill-emerald-500 align-[-0.32em] text-white drop-shadow-sm"
              />
              {license}
            </a>{" "}
            {description}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              className={marketingButton("default", "marketing-deploy")}
              href={DEPLOY_URL}
            >
              {HOME_HERO.links.getStarted}
            </a>{" "}
            <a
              className={marketingButton("outline", "gap-1")}
              data-testid="marketing-demo-link"
              href="/jobs"
            >
              <CursorIcon />
              {HOME_HERO.links.demo}
            </a>
            <CopyAgentInstructions tertiary />
          </div>
          <a
            aria-label="Open the live demo board"
            className="bg-card ring-line-strong block overflow-hidden rounded-2xl shadow-(--shadow-panel) ring-1 md:hidden"
            href="/jobs"
          >
            <ThemedImage
              alt="Sample jobs at Stripe, Vercel and Apple on a phone"
              className="block h-auto w-full"
              name="mobileListLight"
              priority
            />
          </a>
        </Container>
      </Section>
      <div className="marketing-shot @container relative mx-auto mb-10 hidden aspect-[1.76] max-h-[560px] w-[calc(100%-5rem)] overflow-hidden rounded-3xl md:block">
        <div className="ring-line-strong absolute inset-x-8 top-10 overflow-hidden rounded-xl bg-(--window) shadow-(--shadow-frame) ring-1 lg:inset-x-12 lg:top-12">
          <div
            aria-hidden="true"
            className="relative flex h-[30px] items-center gap-1.5 px-3"
            data-markdown-ignore
          >
            <span className="size-2 rounded-full bg-(--window-dot)" />
            <span className="size-2 rounded-full bg-(--window-dot)" />
            <span className="size-2 rounded-full bg-(--window-dot)" />
            <span className="bg-card ring-line absolute top-1.5 left-1/2 flex h-[18px] w-[220px] -translate-x-1/2 items-center justify-center rounded-sm ring-1 ring-inset dark:bg-white/6">
              <span className="text-subtle text-[10px] leading-3">
                jobs.yourbrand.com · Sample jobs
              </span>
            </span>
          </div>
          <ThemedImage
            alt="Bordful preview with sample jobs at Stripe, Vercel, Apple and OpenAI"
            className="bg-card h-auto w-full"
            name="boardLight"
            priority
          />
        </div>
        <PhoneShot
          alt="Sample Stripe job page on a phone"
          className="absolute top-[14%] right-6 hidden w-[208px] @min-[944px]:block"
          name="mobileJob"
        />
      </div>
      <Container className="pb-8">
        {" "}
        <ul
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4"
          data-testid="hero-reassurance"
        >
          {HOME_REASSURANCE.items.map((item) => (
            <li className="flex flex-col gap-0.5" key={item.title}>
              <strong className="text-foreground text-[13px] leading-5 font-semibold">
                {item.title}
              </strong>{" "}
              <span className="text-muted-foreground text-[13px] leading-5">
                {item.body}
              </span>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
