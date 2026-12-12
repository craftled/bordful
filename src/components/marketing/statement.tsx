import { Container } from "./container";
import { HOME_STATEMENT } from "./home-content";
import { Section } from "./section";

// One sentence for what the board does, built from the feature list:
// Bordfeed jobs, Resend alerts and Stripe paid posts.
const parts = HOME_STATEMENT;

export function Statement() {
  return (
    <Section className="hidden border-b-0 md:block md:py-16">
      <Container>
        <p className="text-subtle max-w-[760px] text-2xl leading-8 font-medium tracking-[-0.01em] md:text-[28px] md:leading-9">
          {parts.map((part, index) => (
            <span key={part.text}>
              {index > 0 ? " " : null}
              {part.highlight || index === 0 ? (
                <span
                  className={
                    part.highlight
                      ? "bg-tag text-foreground rounded-md box-decoration-clone px-[7px]"
                      : "text-foreground"
                  }
                >
                  {part.text}
                </span>
              ) : (
                part.text
              )}
            </span>
          ))}
        </p>
      </Container>
    </Section>
  );
}
