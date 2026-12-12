import { expect, test } from "@playwright/test";
import type { StoredEmail } from "../mocks/resend";
import { ensureAdmin } from "./support/admin";
import { runCron } from "./support/cron";
import { resendEmails, resetMock } from "./support/mock";
import {
  createJob,
  docId,
  docString,
  readGlobal,
  updateGlobal,
} from "./support/seed";

const DAY_MS = 86_400_000;

function sentTo(email: StoredEmail, recipient: string): boolean {
  return [email.to].flat().includes(recipient);
}

function emailSource(email: StoredEmail): string {
  return `${email.text}\n${email.html}`.replaceAll("&amp;", "&");
}

function linkWith(email: StoredEmail, path: string): string {
  const source = emailSource(email);
  const absolute = new RegExp(
    `https?:\\/\\/[^\\s"'<>]+${path}[^\\s"'<>]*`,
    "u"
  );
  const found = absolute.exec(source);
  if (found !== null) {
    return found[0];
  }
  const relative = new RegExp(`${path}[^\\s"'<>]*`, "u");
  const rel = relative.exec(source);
  if (rel === null) {
    throw new Error(`missing ${path}`);
  }
  return rel[0];
}

test.describe("E8 job-alerts", { tag: ["@E8"] }, () => {
  test("confirms, sends one digest, then unsubscribes", async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    await resetMock();
    const admin = await ensureAdmin(request);
    await updateGlobal(admin, "site-settings", {
      alerts: {
        defaultFrequency: "weekly",
        enabled: true,
        fromEmail: "alerts@board.example",
        fromName: "Example Board Alerts",
        mailingAddress: "123 Example Street",
      },
    });
    const settings = await readGlobal(admin, "site-settings");
    const siteName = docString(settings, "name");

    await page.goto("/alerts");
    await expect(page.getByTestId("alerts-frequency")).toHaveValue("weekly");
    await page.getByTestId("alerts-email").fill("ada@example.com");
    await page.getByTestId("alerts-remote").check();
    await page.getByTestId("alerts-submit").click();
    await expect(page.getByTestId("alerts-status")).toHaveText(
      "Check your inbox to confirm your job alerts."
    );

    const confirmEmails = (await resendEmails()).filter((email) =>
      sentTo(email, "ada@example.com")
    );
    expect(confirmEmails).toHaveLength(1);
    expect(confirmEmails[0]?.subject).toBe(
      `Confirm your job alerts on ${siteName}`
    );
    const [confirmEmail] = confirmEmails;
    if (confirmEmail === undefined) {
      throw new Error("missing confirm email");
    }
    await page.goto(linkWith(confirmEmail, "/alerts/confirm"));
    await page.getByTestId("alerts-confirm-button").click();
    await expect(page.getByTestId("alerts-confirmed")).toBeVisible();

    const created = await createJob(admin, {
      _status: "published",
      companyName: "E8zq Example Co",
      origin: "manual",
      title: "E8zq Remote Role",
      workplaceType: "remote",
    });
    const slug = docString(created, "slug");
    const later = new Date(Date.now() + 8 * DAY_MS).toISOString();
    const digestRun = await runCron(request, "alerts", later);
    expect(digestRun.ok()).toBe(true);

    const emails = (await resendEmails()).filter((email) =>
      sentTo(email, "ada@example.com")
    );
    expect(emails).toHaveLength(2);
    const [, digest] = emails;
    if (digest === undefined) {
      throw new Error("missing digest");
    }
    expect(digest.subject).toBe(`1 new job on ${siteName}`);
    expect(digest.text).toContain(`/jobs/${slug}`);
    const unsubscribeUrl = new URL(
      linkWith(digest, "/alerts/unsubscribe"),
      page.url()
    );
    const token = unsubscribeUrl.searchParams.get("token");
    if (token === null || token.length === 0) {
      throw new Error("missing unsubscribe token");
    }
    const oneClickUrl = `${unsubscribeUrl.origin}/alerts/unsubscribe/one-click?token=${encodeURIComponent(token)}`;
    expect(digest.headers["List-Unsubscribe"]).toBe(`<${oneClickUrl}>`);
    expect(digest.headers["List-Unsubscribe-Post"]).toBe(
      "List-Unsubscribe=One-Click"
    );
    expect(emailSource(digest)).toContain("123 Example Street");

    const redirect = await request.get(oneClickUrl, { maxRedirects: 0 });
    expect(redirect.status()).toBe(303);
    expect(redirect.headers().location).toBe(
      `${unsubscribeUrl.pathname}${unsubscribeUrl.search}`
    );

    const posted = await request.post(oneClickUrl, {
      data: "List-Unsubscribe=One-Click",
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    expect(posted.status()).toBe(200);
    expect(await posted.text()).toBe("");

    await page.goto(linkWith(digest, "/alerts/unsubscribe"));
    await page.getByTestId("alerts-unsubscribe-button").click();
    await expect(page.getByTestId("alerts-unsubscribed")).toBeVisible();

    const ahead = await createJob(admin, {
      _status: "published",
      companyName: "E8zq Example Co",
      origin: "manual",
      // The +8 day digest sets watermark to that faked now. This publishedAt
      // sits in (+8d, +16d], so a still-subscribed Ada would be mailed.
      publishedAt: new Date(Date.now() + 12 * DAY_MS).toISOString(),
      title: "E8zq Remote Role 2",
      workplaceType: "remote",
    });
    const before = (await resendEmails()).length;
    const muchLater = new Date(Date.now() + 16 * DAY_MS).toISOString();
    const quiet = await runCron(request, "alerts", muchLater);
    expect(quiet.ok()).toBe(true);
    expect(await resendEmails()).toHaveLength(before);
    // publishedAt is twelve days ahead, so this row would sort first on /
    // for every later flow. Remove it once the quiet digest has been checked.
    const removed = await admin.delete(`/api/jobs/${docId(ahead)}`);
    expect(removed.ok()).toBe(true);
    await admin.dispose();
  });
});
