import { Plus } from "lucide-react";
import { Container } from "./container";
import { FAQ_CATEGORIES, FAQ_GROUPS_HEADER, questions } from "./faq";
import { SectionHeader } from "./section-header";

export function FaqGroups() {
  return (
    <Container className="px-6">
      <SectionHeader
        className="py-10 md:py-16"
        description={FAQ_GROUPS_HEADER.lede}
        eyebrow="FAQ"
        headingLevel="h1"
        title={FAQ_GROUPS_HEADER.heading[0]}
        titleMuted={FAQ_GROUPS_HEADER.heading[1]}
      />
      <div className="border-line border-b">
        {FAQ_CATEGORIES.map((category) => (
          <section
            className="border-line grid gap-5 border-t py-8 md:grid-cols-[1fr_2fr] md:gap-16 md:py-12"
            key={category.label}
          >
            <h2 className="text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[28px] md:leading-9">
              {category.label}
            </h2>
            <div className="divide-line -my-4 divide-y">
              {questions
                .filter((item) =>
                  (category.questions as readonly string[]).includes(
                    item.question
                  )
                )
                .map((item) => (
                  <details
                    className="group"
                    key={item.question}
                    open={item === questions[0]}
                  >
                    <summary className="flex cursor-pointer items-center justify-between gap-5 py-5 text-base font-medium">
                      {item.question}
                      <Plus
                        aria-hidden="true"
                        className="text-muted-foreground size-4 shrink-0 group-open:rotate-45 motion-safe:transition-transform"
                      />
                    </summary>
                    <p className="text-muted-foreground max-w-[620px] pb-5 text-[15px] leading-6">
                      {item.answer}
                    </p>
                  </details>
                ))}
            </div>
          </section>
        ))}
      </div>
    </Container>
  );
}
