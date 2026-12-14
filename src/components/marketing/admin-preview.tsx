import Image from "next/image";

import { Container } from "./container";
import { HOME_ADMIN_PREVIEW } from "./home-content";
import { Section } from "./section";

export function AdminPreview() {
  return (
    <Section className="border-b-0" id="admin">
      <Container className="flex flex-col gap-5">
        <div className="flex max-w-[620px] flex-col gap-3">
          <p className="bg-tag text-muted-foreground flex h-5 items-center self-start rounded-sm px-[7px] text-[11px] leading-[14px] font-medium">
            {HOME_ADMIN_PREVIEW.eyebrow}
          </p>
          <h2
            className="text-foreground text-2xl leading-7 font-medium tracking-[-0.02em] md:text-3xl md:leading-9"
            id="admin-preview-heading"
          >
            {HOME_ADMIN_PREVIEW.heading}
          </h2>
          <p className="text-muted-foreground text-[15px] leading-6">
            {HOME_ADMIN_PREVIEW.description}
          </p>
        </div>
        <figure className="flex flex-col gap-2">
          <a
            aria-label="Open full-size dashboard preview"
            className="ring-line-strong overflow-hidden rounded-2xl shadow-(--shadow-panel) ring-1"
            href="/admin-preview.png"
          >
            <Image
              alt={HOME_ADMIN_PREVIEW.alt}
              className="block h-auto w-full"
              height={840}
              sizes="(max-width: 768px) 100vw, min(1100px, 90vw)"
              src="/admin-preview.png"
              width={1280}
            />
          </a>
          <figcaption className="text-muted-foreground text-[13px] leading-5">
            {HOME_ADMIN_PREVIEW.caption}
          </figcaption>
        </figure>
      </Container>
    </Section>
  );
}
