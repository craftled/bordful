# Customization

Keep customizations in these three places:

1. Admin settings (Site settings). See [Configuration](configuration.md) and [Theming](theming.md).
2. `bordful.config.ts`. See [Configuration](configuration.md).
3. `src/custom/**`.

Check config keys on every upgrade. For example, remove the retired `bordfeed.syncCron` key before starting the current server. See [Upgrading](../UPGRADING.md).

## UI components

Bordful keeps its shadcn/ui components in `src/components/ui`. The `base-nova` preset in `components.json` selects Base UI for new components. Preview additions with `bunx shadcn add <component> --dry-run --view` and check the styles against the [board theme](theming.md). If generated code imports `cn` from the `cn` package, use Bordful’s existing `@/lib/utils` import and omit the extra dependency.

Use `Button` for actions and `Input` with a visible label for text fields. For navigation, apply `buttonClass` from `@/components/ui/button-styles` to a link. This keeps link behavior and lets Server Components share the same styles.

## Slot registry

`src/custom/index.ts` exports `customSlots`. Slots:

| Slot | When it renders |
| --- | --- |
| `header` | Replaces the default site header. |
| `footer` | Replaces the default site footer. |
| `job-card-extra` | Extra content on a job card. It renders above the card link, so its own links and buttons stay clickable. |

A missing slot keeps the default UI. Minimal registration:

```tsx
import type { ComponentType } from "react";

import type { SlotId } from "@/config/slots";

function ExampleJobNote() {
  return <p>From Example Board</p>;
}

export const customSlots: Partial<Record<SlotId, ComponentType>> = {
  "job-card-extra": ExampleJobNote,
};
```

Do not add dependencies for a slot. Use the components already in the repo, or plain elements.

## Agent-readable pages

bordful.com serves its public pages for AI agents as well as browsers. A board with `BORDFUL_MARKETING=false` is unchanged.

- `/llms.txt` lists every public page as its markdown URL: the docs, the marketing pages and the board index pages. No job posting URL is listed.
- `/llms-full.txt` serves every docs page in one file, each behind a `Source` line.
- Every docs, marketing and board index page has a markdown version at its own URL plus `.md` (`/index.md` for the home page), and returns markdown when a request sends `Accept: text/markdown`. `/post` and `/alerts` are the exceptions (listing submission and alert signup, not reading material; see `NO_MARKDOWN` in `src/lib/docs/agent-docs-paths.ts`). The markdown is generated from the same data modules the pages render. The parity tests check one direction: every rendered segment and heading appears in the markdown. A separate test fails if a markdown heading repeats the page title, which the HTML page never renders twice.
- Docs pages carry Copy as Markdown, Open in ChatGPT and Open in Claude actions, built from the page's absolute markdown URL.
