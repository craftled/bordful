import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const MARKETING_PAGES = [
  "/showcase",
  "/changelog",
  "/about",
  "/privacy",
  "/terms",
  "/alternatives",
  "/alternatives/wp-job-manager",
];

function marketingBase(): string {
  if (process.env.E2E_MARKETING_BASE_URL) {
    return process.env.E2E_MARKETING_BASE_URL;
  }
  const port = process.env.APP_MARKETING_PORT ?? "3001";
  return `http://127.0.0.1:${port}`;
}

async function expectOneHeading(page: Page, url: string): Promise<void> {
  const response = await page.goto(url);
  expect(response?.status()).toBe(200);
  await expect(page.locator("h1")).toHaveCount(1);
}

test.describe("E10 marketing-flag", { tag: ["@E10"] }, () => {
  for (const [path, width, shot] of [
    ["/", 375, "mobile-rows"],
    ["/", 1360, "board"],
    ["/features", 1360, "job"],
    ["/showcase", 375, "board"],
  ] as const) {
    test(`only preloads the saved hero theme on ${path} at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.emulateMedia({ colorScheme: "light" });
      await page.addInitScript(() =>
        localStorage.setItem("bordful:theme", "dark")
      );
      const prefix = `/marketing/shots/${shot}-`;
      const requests: string[] = [];
      page.on("request", (request) => {
        const { pathname } = new URL(request.url());
        if (pathname.startsWith(prefix)) {
          requests.push(pathname);
        }
      });
      await page.goto(new URL(path, marketingBase()).href);
      const expected = `${prefix}dark.webp`;
      const hero = page.locator('main img[fetchpriority="high"]:visible');
      await expect(hero).toHaveAttribute("src", expected);
      await hero.evaluate((image: HTMLImageElement) => image.decode());
      await expect(
        page.locator(`link[rel="preload"][as="image"][href$="${expected}"]`)
      ).toHaveAttribute("fetchpriority", "high");
      expect(requests).toEqual([expected]);
    });
  }

  test("fork serves the board and marketing serves the site", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    await page.goto("/");
    await expect(page.getByTestId("job-list")).toBeVisible();
    await expect(page.getByTestId("marketing-home")).toHaveCount(0);
    await expect(page.getByTestId("site-footer")).toBeVisible();

    const blocked = await Promise.all(
      MARKETING_PAGES.map((path) => request.get(path))
    );
    for (const response of blocked) {
      expect(response.status()).toBe(404);
    }

    const marketing = marketingBase();
    await page.goto(marketing);
    await expect(page.getByTestId("marketing-home")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "MIT licensed", exact: true })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Copy AI setup prompt" })
    ).toBeVisible();
    await expect(
      page
        .getByRole("banner")
        .getByRole("link", { name: "Self-host", exact: true })
    ).toHaveAttribute("href", "/docs/deploy");
    await expect(
      page
        .getByTestId("marketing-footer")
        .getByRole("link", { name: "Self-host", exact: true })
    ).toHaveAttribute("href", "/docs/deploy");
    const preview = page.getByAltText("Screenshot of the Bordful admin");
    await preview.scrollIntoViewIfNeeded();
    await preview.evaluate((image: HTMLImageElement) => image.decode());
    await page.goto(new URL("/jobs", marketing).href);
    await expect(page.getByTestId("job-list")).toBeVisible();

    await expectOneHeading(page, new URL("/showcase", marketing).href);
    await expectOneHeading(page, new URL("/changelog", marketing).href);
    await expectOneHeading(page, new URL("/about", marketing).href);
    await expectOneHeading(page, new URL("/privacy", marketing).href);
    await expectOneHeading(page, new URL("/terms", marketing).href);
    await expectOneHeading(page, new URL("/alternatives", marketing).href);
    await expectOneHeading(
      page,
      new URL("/alternatives/wp-job-manager", marketing).href
    );
  });
});
