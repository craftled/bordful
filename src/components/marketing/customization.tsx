import { ArrowUpRight, Blocks, MessagesSquare, Paintbrush } from "lucide-react";
import { marketingButton } from "./button-styles";
import { Container } from "./container";
import { CopyAgentInstructions } from "./copy-agent-instructions";
import { HOME_CUSTOMIZATION as content } from "./home-content";
import { Section } from "./section";
import { SectionHeader } from "./section-header";

const icons = {
  design: Paintbrush,
  features: Blocks,
  community: MessagesSquare,
};

export function Customization() {
  return (
    <Section id="customize">
      <Container className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        <div className="flex flex-col gap-6">
          <SectionHeader
            description={content.description}
            eyebrow={content.eyebrow}
            title={content.title}
          />
          <div className="flex flex-wrap items-center gap-3">
            <CopyAgentInstructions purpose="customize" />
            <a
              className={marketingButton("outline", "gap-1")}
              href={content.href}
            >
              {content.request}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
        </div>
        <ul className="divide-line divide-y">
          {content.items.map(({ title, body, id }) => {
            const Icon = icons[id];
            return (
              <li
                className="flex items-start gap-4 py-4 first:pt-0 last:pb-0"
                key={id}
              >
                <Icon
                  aria-hidden="true"
                  className="mt-0.5 size-5 shrink-0"
                  strokeWidth={1.6}
                />
                <div>
                  <h3 className="text-[15px] font-medium">{title}</h3>
                  <p className="text-muted-foreground mt-1 text-[14px] leading-5">
                    {body}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </Section>
  );
}
