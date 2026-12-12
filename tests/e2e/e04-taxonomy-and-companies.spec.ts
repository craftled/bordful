import type { APIRequestContext, Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

import { ensureAdmin } from "./support/admin";
import { createCompany, createJob, docString } from "./support/seed";

async function expectArchive(page: Page, path: string): Promise<void> {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page.getByTestId("taxonomy-heading")).toBeVisible();
}

async function redirectTo(
  request: APIRequestContext,
  path: string
): Promise<string> {
  const response = await request.get(path, { maxRedirects: 0 });
  expect(response.status()).toBeGreaterThanOrEqual(300);
  expect(response.status()).toBeLessThan(400);
  const location = response.headers().location ?? "";
  return new URL(location, "http://127.0.0.1").pathname;
}

test.describe("E4 taxonomy-and-companies", { tag: ["@E4"] }, () => {
  test("serves taxonomy archives and the company page", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const admin = await ensureAdmin(request);
    const company = await createCompany(admin, {
      domain: "e4.example",
      name: "E4zq Example Co",
      website: "https://e4.example",
    });
    await createJob(admin, {
      _status: "published",
      careerLevel: ["Senior"],
      skills: [{ value: "E4zq Testing" }],
      categories: [{ value: "Engineering" }],
      salaryMinUsd: 105_000,
      salaryMaxUsd: 125_000,
      company: company.id,
      companyName: "E4zq Example Co",
      countryCode: "DE",
      employmentType: "full-time",
      languages: [{ value: "en" }],
      origin: "manual",
      seniority: "senior",
      title: "E4zq Senior Role",
      workplaceType: "remote",
    });
    await admin.dispose();
    const companySlug = docString(company, "slug");

    await page.goto("/jobs");
    await expect(page.getByTestId("taxonomy-hub")).toBeVisible();
    expect(await page.getByTestId("taxonomy-link").count()).toBeGreaterThan(0);

    await expectArchive(page, "/jobs/type/full-time");
    await expectArchive(page, "/jobs/level/senior");
    await expectArchive(page, "/jobs/location/remote");
    await expectArchive(page, "/jobs/location/de");
    await expectArchive(page, "/jobs/language/en");

    const missing = await request.get("/jobs/type/volunteer");
    expect(missing.status()).toBe(404);
    expect(await redirectTo(request, "/jobs/type/full-time/page/1")).toBe(
      "/jobs/type/full-time"
    );
    expect(await redirectTo(request, "/jobs/page/1")).toBe("/");

    const canonical = page.locator('link[rel="canonical"]');
    const { origin } = new URL(page.url());
    await page.goto("/browse?utm_source=qa");
    await expect(canonical).toHaveAttribute("href", `${origin}/browse`);
    await page.getByRole("link", { name: "E4zq Testing" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "E4zq Testing jobs"
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      "noindex, follow"
    );
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
      "/browse/skill/e4zq-testing"
    );
    await page.goto("/browse/hiring/engineering");
    await expect(
      page.locator("article").getByRole("link", { name: "E4zq Example Co" })
    ).toBeVisible();
    await page.goto("/browse/salary/100k-to-under-150k");
    await expect(page.locator("article")).toContainText("E4zq Senior Role");
    await page.goto("/companies");
    await expect(canonical).toHaveAttribute("href", `${origin}/companies`);
    await expect(
      page.locator(
        `[data-testid="company-row"][data-company-slug="${companySlug}"]`
      )
    ).toBeVisible();
    const companyPage = await page.goto(`/companies/${companySlug}`);
    expect(companyPage?.status()).toBe(200);
    await expect(canonical).toHaveAttribute(
      "href",
      `${origin}/companies/${companySlug}`
    );
    await expect(
      page.getByTestId("job-row").filter({ hasText: "E4zq Senior Role" })
    ).toHaveCount(1);
  });
});
