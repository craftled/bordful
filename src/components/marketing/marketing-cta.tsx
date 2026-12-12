import type { ReactNode } from "react";
import { Fragment } from "react";
import { AppLink as Link } from "@/components/app-link";

import { marketingButton } from "@/components/marketing/button-styles";

import { Container } from "./container";
import { Section } from "./section";

export interface MarketingCtaAction {
  external?: boolean;
  href: string;
  label: string;
}

export function MarketingCta({
  actions,
  description,
  headingLevel = "h2",
  title,
  titleMuted,
}: {
  actions: readonly MarketingCtaAction[];
  description: ReactNode;
  headingLevel?: "h2" | "h3";
  title: string;
  titleMuted?: string;
}) {
  const Heading = headingLevel;

  return (
    <Section className="border-b-0">
      <Container className="flex flex-col gap-6 px-6 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="flex flex-col gap-3">
          <Heading className="flex flex-col text-[28px] leading-9 font-medium tracking-[-0.02em] text-balance md:text-4xl md:leading-10">
            <span className="text-foreground">{title}</span>
            {titleMuted ? (
              <span className="text-foreground/60"> {titleMuted}</span>
            ) : null}
          </Heading>
          <p className="text-muted-foreground max-w-[520px] text-[15px] leading-6">
            {description}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {actions.map((action, index) => {
            const className = marketingButton(
              index === 0 ? "default" : "outline"
            );
            return (
              <Fragment key={action.href}>
                {/* A space between the buttons in the text layer; the flex
                  row collapses it visually. */}{" "}
                {action.external ? (
                  <a
                    className={className}
                    href={action.href}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {action.label}
                  </a>
                ) : (
                  <Link className={className} href={action.href}>
                    {action.label}
                  </Link>
                )}
              </Fragment>
            );
          })}
        </div>
      </Container>
    </Section>
  );
}
