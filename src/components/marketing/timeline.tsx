import { Container } from "./container";
import { HOME_TIMELINE } from "./home-content";
import { Section } from "./section";
import { SectionHeader } from "./section-header";

const STEPS = HOME_TIMELINE.steps;

export function Timeline() {
  return (
    <Section className="border-b-0 pb-4 md:pt-20 md:pb-6">
      <Container className="flex flex-col gap-5 md:gap-9">
        <SectionHeader
          eyebrow={HOME_TIMELINE.eyebrow}
          phone="uppercase"
          title={HOME_TIMELINE.heading[0]}
          titleMuted={HOME_TIMELINE.heading[1]}
        />
        <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, index) => (
            <li className="flex items-start gap-3 md:flex-col" key={step.title}>
              <span
                aria-hidden="true"
                className="bg-tag text-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-medium"
              >
                {index + 1}
              </span>
              <div className="flex flex-col gap-1 md:gap-1.5 md:pr-5">
                <p className="text-subtle hidden text-[0.6875rem] leading-[1.4] font-semibold tracking-[0.06em] uppercase md:block">
                  {step.when}
                </p>
                <h3 className="text-foreground text-[15px] leading-6 font-medium">
                  {step.title}
                </h3>
                <p className="text-muted-foreground text-[13px] leading-5">
                  {step.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}
