import { existsSync } from "node:fs";
import { join } from "node:path";

import { expect, test } from "vitest";
import type { MarketingLink } from "./nav-links";
import { MARKETING_FOOTER_COLUMNS, MARKETING_HEADER_LINKS } from "./nav-links";

const ROOT = process.cwd();

// Route files for every in-app target. A link to a page that is not here 404s.
const ROUTE_FILES: Record<string, string> = {
  "/about": "src/app/(marketing)/about/page.tsx",
  "/alternatives": "src/app/(marketing)/alternatives/page.tsx",
  "/changelog": "src/app/(marketing)/changelog/page.tsx",
  "/docs": "src/app/(marketing)/docs/page.tsx",
  "/faq": "src/app/(marketing)/faq/page.tsx",
  "/features": "src/app/(marketing)/features/page.tsx",
  "/feed.xml": "src/app/feed.xml/route.ts",
  "/jobs": "src/app/(site)/jobs/page.tsx",
  "/llms.txt": "src/app/llms.txt/route.ts",
  "/privacy": "src/app/(marketing)/privacy/page.tsx",
  "/showcase": "src/app/(marketing)/showcase/page.tsx",
  "/terms": "src/app/(marketing)/terms/page.tsx",
};

function allLinks(): MarketingLink[] {
  return [
    ...MARKETING_HEADER_LINKS,
    ...MARKETING_FOOTER_COLUMNS.flatMap((column) => column.items),
  ];
}

test("every in-app marketing link points at an existing route", () => {
  const internal = allLinks()
    .map((link) => link.href)
    .filter((href) => href.startsWith("/"));

  for (const href of internal) {
    const path = href.split("#")[0] ?? "/";
    if (path === "/") {
      continue;
    }
    if (path.startsWith("/docs/")) {
      expect(existsSync(join(ROOT, `${path}.md`)), href).toBe(true);
      continue;
    }
    const file = ROUTE_FILES[path];
    expect(file, `no route mapped for ${href}`).toBeDefined();
    expect(existsSync(join(ROOT, file ?? "")), href).toBe(true);
  }
});

test("header and footer links have no dead anchors", () => {
  const hrefs = allLinks().map((link) => link.href);
  expect(hrefs).toContain("/features");
  expect(hrefs.filter((href) => href.startsWith("#"))).toEqual([]);
});

test("Alternatives is in the Company footer column and not in the header", () => {
  const company = MARKETING_FOOTER_COLUMNS.find(
    (column) => column.title === "Company"
  );

  expect(company?.items.map((item) => item.label)).toEqual([
    "About",
    "Alternatives",
    "Bordfeed",
  ]);
  expect(
    MARKETING_HEADER_LINKS.some((item) => item.href === "/alternatives")
  ).toBe(false);
});
