import { expect, test } from "@playwright/test";

import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./support/admin";
import {
  installCspProbe,
  nonceFromAttributes,
  readCspViolations,
  readScripts,
  sha256Base64,
} from "./support/html";

const ADMIN_HOME = /\/admin\/?$/u;
const FORGOT_PAGE = /\/admin\/forgot$/u;

test("first admin registration checks the current passwords on the first submit", async ({
  page,
}) => {
  await page.goto("/admin");
  const email = page.locator('input[name="email"]');
  await expect(email).toBeVisible();
  // CI starts with an empty database. A local rerun after setup must
  // redirect to login and reject any attempt to register another admin.
  if (!process.env.CI && page.url().includes("/admin/login")) {
    const duplicate = await page.request.post("/api/users/first-register", {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(duplicate.status()).toBe(403);
    return;
  }
  const password = page.locator('input[name="password"]');
  const confirmation = page.locator('input[name="confirm-password"]');
  const submit = page.getByRole("button", { name: "Create user" });
  let registrations = 0;
  page.on("request", (request) => {
    if (
      request.method() === "POST" &&
      request.url().endsWith("/api/users/first-register")
    ) {
      registrations += 1;
    }
  });

  await email.fill(ADMIN_EMAIL);
  await password.fill(ADMIN_PASSWORD);
  await confirmation.fill(ADMIN_PASSWORD);
  await password.fill("different-password");
  await submit.click();
  await expect(confirmation).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("Passwords do not match.").first()).toBeVisible();
  expect(registrations).toBe(0);

  // Start cold again. Waiting for validation here would hide the race.
  await page.reload();
  await email.fill(ADMIN_EMAIL);
  await password.fill(ADMIN_PASSWORD);
  const registered = page.waitForResponse("**/api/users/first-register");
  await confirmation.fill(ADMIN_PASSWORD);
  await submit.click();
  await expect(page).toHaveURL(ADMIN_HOME);
  expect(registrations).toBe(1);
  expect(await (await registered).json()).toMatchObject({
    user: { email: ADMIN_EMAIL, roles: ["admin"] },
  });
  await page.reload();
  await expect(page.getByRole("navigation").first()).toBeVisible();
});

test("an admin can sign in without CSP violations", async ({
  page,
  request,
}) => {
  // This test also runs independently of the first-user flow.
  const setup = await request.post("/api/users/first-register", {
    data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  });
  expect([200, 403]).toContain(setup.status());
  const loginDocument = await request.get("/admin/login");
  expect(loginDocument.ok()).toBe(true);
  const policy = loginDocument.headers()["content-security-policy"] ?? "";
  const html = await loginDocument.text();
  const scripts = readScripts(html);
  expect(scripts.length).toBeGreaterThan(0);

  for (const script of scripts) {
    const nonce = nonceFromAttributes(script.attrs);
    if (nonce === null) {
      const digest = sha256Base64(script.body);
      expect(policy.includes(`sha256-${digest}`)).toBe(true);
    } else {
      expect(policy).toContain(`'nonce-${nonce}'`);
    }
  }

  const consoleMessages: string[] = [];
  page.on("console", (message) => {
    consoleMessages.push(message.text());
  });
  await installCspProbe(page);

  await page.goto("/admin/login");
  await page.getByLabel("Email").fill(ADMIN_EMAIL);
  await page.locator("input[name='password']").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Login" }).click();
  await expect(page).toHaveURL(ADMIN_HOME);
  await expect(page.getByRole("navigation").first()).toBeVisible();

  const cspViolations = consoleMessages.filter(
    (message) =>
      message.includes("Content Security Policy") ||
      message.includes("Refused to")
  );
  expect(cspViolations).toEqual([]);
  expect(await readCspViolations(page)).toEqual([]);

  const admin = await request.get("/admin");
  expect(admin.headers()["content-security-policy"]).toContain("nonce-");
});

test("forgot password explains the CLI reset instead of offering an email form", async ({
  page,
}) => {
  await page.goto("/admin/login");
  await page.getByText("Forgot password?").click();
  await expect(page).toHaveURL(FORGOT_PAGE);
  await expect(page.getByTestId("forgot-password")).toContainText(
    "bun run bordful reset-password"
  );
  await expect(page.getByRole("textbox")).toHaveCount(0);
});
