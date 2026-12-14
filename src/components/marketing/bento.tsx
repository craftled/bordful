import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

import { Container } from "./container";
import {
  HOME_BENTO,
  HOME_BENTO_EXAMPLE,
  HOME_JOB_POSTING_CODE,
} from "./home-content";
import { SectionHeader } from "./section-header";
import { PhoneShot, Shot } from "./shots";

const CARDS = HOME_BENTO.cards;
const PHONE_ORDER = HOME_BENTO.phoneOrder;
const JOB_POSTING_CODE = Array.from(
  HOME_JOB_POSTING_CODE.matchAll(
    /(?<key>"[^"]*")(?=:)|(?<value>"[^"]*")|(?<number>\d+)|[^"\d]+/gu
  ),
  ({ 0: token, groups, index }) => {
    const color = cn(
      groups?.key && "text-[#61baff]",
      groups?.value && "text-[#65e6bf]",
      groups?.number && "text-[#c59aff]"
    );
    return color ? (
      <span className={color} key={index}>
        {token}
      </span>
    ) : (
      token
    );
  }
);
const EXAMPLE = HOME_BENTO_EXAMPLE;

function Card({
  children,
  className,
  description,
  inverse = false,
  title,
}: {
  children: ReactNode;
  className?: string;
  description: string;
  inverse?: boolean;
  title: string;
}) {
  return (
    <div
      className={cn(
        "text-foreground ring-line-strong relative flex min-w-0 flex-col gap-1 overflow-hidden rounded-2xl px-6 py-7 ring-1 ring-inset lg:px-8",
        inverse ? "marketing-dark bg-(--inverse-card)" : "bg-card",
        className
      )}
    >
      <h3 className="text-[15px] leading-6 font-medium">{title}</h3>
      <p className="text-muted-foreground text-[13px] leading-5">
        {description}
      </p>
      {children}
    </div>
  );
}

export function Bento() {
  return (
    <section
      aria-labelledby="marketing-bento-heading"
      className="scroll-mt-16"
      id="features"
    >
      <Container className="pt-10 pb-5 md:pt-16 md:pb-8">
        <SectionHeader
          eyebrow={HOME_BENTO.eyebrow}
          id="marketing-bento-heading"
          phone="uppercase"
          title={HOME_BENTO.heading[0]}
          titleMuted={HOME_BENTO.heading[1]}
        />
      </Container>
      {/* Paper's phone home keeps the copy and drops the pictures. */}
      <ul className="flex flex-col gap-3 px-4 pb-4 md:hidden">
        {PHONE_ORDER.map((key) => (
          <li
            className="bg-card ring-line-strong flex flex-col gap-1.5 rounded-xl p-5 ring-1 ring-inset"
            key={key}
          >
            <h3 className="text-foreground text-[15px] leading-6 font-medium">
              {CARDS[key].title}
            </h3>
            <p className="text-muted-foreground text-[13px] leading-5">
              {CARDS[key].description}
            </p>
          </li>
        ))}
      </ul>
      <div className="mx-10 hidden gap-5 md:grid md:grid-cols-2">
        <Card className="h-[440px]" {...CARDS.alerts}>
          <div className="mt-7 flex justify-center gap-4 lg:gap-7">
            <PhoneShot
              alt="The board home on a phone"
              className="w-[44%] max-w-[190px]"
              name="mobileHome"
            />
            <PhoneShot
              alt="A job page on a phone"
              className="mt-8 w-[44%] max-w-[190px]"
              name="mobileJob"
            />
          </div>
        </Card>
        <Card className="h-[440px] [content-visibility:auto]" {...CARDS.brand}>
          <Shot
            alt="The board in the light theme"
            className="relative left-0 mt-7 h-[273px] w-[480px] rounded-lg md:h-[319px] md:w-[560px]"
            name="boardLight"
          />
          <Shot
            alt="The board with a dark theme"
            className="absolute top-[200px] left-24 h-[273px] w-[480px] rounded-lg ring-white/8 md:left-[140px] md:h-[319px] md:w-[560px]"
            name="boardDark"
          />
        </Card>
        <Card className="min-h-[300px]" {...CARDS.seo}>
          {/* Long lines wrap inside the card instead of running off its
              edge on narrower screens. */}
          <pre className="ring-line mt-[31px] rounded-lg bg-[#18191d] p-4 text-[0.8125rem] leading-[1.6] tracking-normal break-words whitespace-pre-wrap text-[#b2b5bf] tabular-nums ring-1 ring-inset">
            <code>{JOB_POSTING_CODE}</code>
          </pre>
        </Card>
        <Card className="min-h-[300px]" inverse {...CARDS.paid}>
          {/* Decorative mock of a Stripe checkout for the paid card. The
              honest summary is the card copy; the mock itself is for human
              readers only. */}
          <div className="mt-[31px] flex flex-col" data-markdown-ignore>
            <dl className="flex gap-2.5">
              <div className="flex flex-1 flex-col gap-1 rounded-lg p-3.5 ring-1 ring-(--kbd-on-outline) ring-inset">
                <dt className="text-muted-foreground text-[12px] leading-4">
                  {EXAMPLE.priceName}
                </dt>
                <dd className="text-[22px] leading-[26px] font-medium">
                  {EXAMPLE.priceLabel}
                </dd>
                <dd className="text-subtle text-[11px] leading-[14px]">
                  {EXAMPLE.paidThrough}
                </dd>
              </div>
              <div className="bg-primary text-primary-foreground flex flex-1 flex-col gap-1 rounded-lg p-3.5">
                <dt className="text-primary-foreground/65 text-[12px] leading-4">
                  {EXAMPLE.listedFor}
                </dt>
                <dd className="text-[22px] leading-[26px] font-medium">
                  {EXAMPLE.durationDays} days
                </dd>
                <dd className="text-primary-foreground/65 text-[11px] leading-[14px]">
                  {EXAMPLE.thenExpires}
                </dd>
              </div>
            </dl>
            <p
              aria-hidden="true"
              className="bg-primary text-primary-foreground mt-[18px] flex h-9 items-center justify-center rounded-full text-[13px] leading-4 font-medium shadow-(--shadow-button)"
            >
              {EXAMPLE.continue} &#8599;
            </p>
            <p className="text-subtle mt-3.5 text-xs leading-4">
              {EXAMPLE.note}
            </p>
          </div>
        </Card>
      </div>
    </section>
  );
}
