import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// h1 is a page header: centered on desktop, left-aligned on mobile, with a
// plain eyebrow. h2 is a section header: left-aligned with a tag eyebrow.
// titleMuted is the second, lighter line of Paper's two-tone headings.
export function SectionHeader({
  className,
  description,
  eyebrow,
  headingLevel = "h2",
  id,
  phone = "tag",
  title,
  titleMuted,
}: {
  className?: string;
  /** On phones, section labels can use uppercase text in place of a tag. */
  phone?: "tag" | "uppercase";
  description?: ReactNode;
  eyebrow?: string;
  headingLevel?: "h1" | "h2";
  id?: string;
  title: string;
  titleMuted?: string;
}) {
  const Heading = headingLevel;
  const page = headingLevel === "h1";
  const uppercase = !page && phone === "uppercase";

  return (
    <div
      className={cn(
        "flex flex-col",
        page && "gap-5 md:items-center md:text-center",
        !page && (uppercase ? "gap-5 md:gap-3.5" : "gap-3.5"),
        className
      )}
    >
      {eyebrow ? (
        <p
          className={cn(
            "self-start text-[12px] leading-4 font-medium",
            page &&
              "bg-card ring-line-strong text-foreground rounded-full px-2.5 py-0.5 ring-1 md:self-center md:bg-transparent md:px-0 md:py-0 md:text-[13px] md:leading-[19px] md:ring-0",
            !page &&
              "bg-tag text-muted-foreground flex h-5 items-center rounded-sm px-[7px] text-[11px] leading-[14px]",
            uppercase &&
              "text-subtle md:bg-tag md:text-muted-foreground h-auto bg-transparent px-0 tracking-[0.04em] uppercase md:h-5 md:rounded-sm md:px-[7px] md:tracking-normal md:normal-case"
          )}
        >
          {eyebrow}
        </p>
      ) : null}
      <Heading
        className={cn(
          "text-foreground flex flex-col text-balance",
          page
            ? "text-4xl leading-none font-[550] tracking-[-0.02em] lg:text-[3.5rem]"
            : "text-[28px] leading-9 font-medium tracking-[-0.01em]"
        )}
        id={id}
      >
        <span>{title}</span>
        {titleMuted ? (
          <span
            className={cn(
              page && "text-subtle",
              !page && "text-(--text-faint)",
              uppercase && "text-subtle md:text-(--text-faint)"
            )}
          >
            {" "}
            {titleMuted}
          </span>
        ) : null}
      </Heading>
      {description ? (
        <p className="text-muted-foreground max-w-[560px] text-[15px] leading-6">
          {description}
        </p>
      ) : null}
    </div>
  );
}
