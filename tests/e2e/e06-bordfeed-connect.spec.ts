import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import type { BordfeedRequestLog } from "../mocks/bordfeed";
import { loginInBrowser } from "./support/admin";
import { bordfeedRequests, resetMock } from "./support/mock";
import { readGlobal } from "./support/seed";

const CREDIT_LABEL = "Show the Jobs by Bordfeed credit";
const INSTALL_ID = /^[a-f0-9]{64}$/u;
const CONNECTED_MESSAGE = /^Connected\. Synced 25 jobs/u;
const FEED_JOBS_PATH = /^\/api\/v1\/feeds\/[^/]+\/jobs$/u;

function queryValues(value: string | string[] | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

async function setShowAttribution(page: Page, show: boolean): Promise<void> {
  await page.goto("/admin");
  const toggle = page.getByLabel(CREDIT_LABEL);
  await expect(toggle).toBeEnabled();
  if (show) {
    await toggle.check();
  } else {
    await toggle.uncheck();
  }

  await expect
    .poll(
      async () => {
        const connection = await readGlobal(
          page.request,
          "bordfeed-connection"
        );
        return connection.showAttribution;
      },
      { timeout: 30_000 }
    )
    .toBe(show);
  await page.reload();
  const stored = page.getByLabel(CREDIT_LABEL);
  if (show) {
    await expect(stored).toBeChecked();
  } else {
    await expect(stored).not.toBeChecked();
  }
}

function registerBodies(
  requests: BordfeedRequestLog[]
): Record<string, unknown>[] {
  return requests
    .filter((entry) => entry.path === "/api/agent/register")
    .map((entry) =>
      entry.body !== null && typeof entry.body === "object"
        ? (entry.body as Record<string, unknown>)
        : {}
    );
}

test.describe("E6 bordfeed-connect", { tag: ["@E6"] }, () => {
  test("connects through the code and workspace steps", async ({ page }) => {
    test.setTimeout(180_000);
    await resetMock();
    await loginInBrowser(page);
    const card = page.getByTestId("bordfeed-connect-card");
    await expect(card).toHaveAttribute("data-state", "sample");

    await page.getByText("Import jobs with Bordfeed (optional)").click();
    await page.getByTestId("bordfeed-email").fill("limited@example.com");
    await page.getByTestId("bordfeed-board-name").fill("Example Board");
    await page.getByTestId("bordfeed-register-submit").click();
    await expect(page.getByTestId("bordfeed-error")).toContainText(
      "5 signups per hour"
    );
    await expect(page.getByTestId("bordfeed-paste-key")).toBeVisible();
    await expect(page.getByTestId("bordfeed-paste-key")).toHaveAttribute(
      "type",
      "password"
    );
    await expect(card).toHaveAttribute("data-state", "sample");

    await page.getByTestId("bordfeed-email").fill("workspace@example.com");
    await page.getByTestId("bordfeed-board-name").fill("Example Board");
    await page.getByTestId("bordfeed-register-submit").click();
    await expect(card).toHaveAttribute("data-state", "awaiting_code");

    await page.getByTestId("bordfeed-code").fill("424242");
    await page.getByTestId("bordfeed-verify-submit").click();
    const workspace = page.getByTestId("bordfeed-workspace-select");
    await workspace.getByRole("combobox").click();
    await page.getByRole("option", { name: "Example Workspace" }).click();
    await expect(page.locator("input[name='workspace']")).toHaveValue(
      "example-workspace"
    );
    await page.getByTestId("bordfeed-workspace-submit").click();
    await page.getByTestId("bordfeed-code").fill("424242");
    await page.getByTestId("bordfeed-verify-submit").click();
    await expect(card).toHaveAttribute("data-state", "connected");
    await expect(page.getByTestId("bordfeed-message")).toHaveText(
      CONNECTED_MESSAGE
    );

    const recorded = await bordfeedRequests();
    const bodies = registerBodies(recorded);
    expect(bodies).toHaveLength(3);
    const last = bodies[2] ?? {};
    expect(last.workspace).toBe("example-workspace");
    for (const body of bodies) {
      expect(body.ref).toBe("bordful");
      expect(body.utm_source).toBe("bordful");
      expect(body.utm_medium).toBe("admin");
      expect(body.utm_campaign).toBe("connect");
      expect(body.agent_name).toBe("bordful");
      expect(body.template_id).toBe("fully-remote");
      expect(body.install_id).toMatch(INSTALL_ID);
    }
    for (const entry of recorded) {
      expect(entry["x-bordfeed-client"]).toBe("bordful/1.0.0");
    }
    const feedJobs = recorded.filter((entry) =>
      FEED_JOBS_PATH.test(entry.path)
    );
    expect(feedJobs.length).toBeGreaterThan(0);
    for (const entry of feedJobs) {
      expect(queryValues(entry.query.include)).toContain("description_html");
    }

    await page.goto("/jobs/search?q=Mock+Feed+Engineer");
    await expect(page.getByTestId("job-count")).toHaveAttribute(
      "data-count",
      "25"
    );
    await page.goto("/jobs/search?q=Sample+Platform+Engineer");
    await expect(page.getByTestId("board-empty")).toBeVisible();

    await setShowAttribution(page, false);
    await page.goto("/");
    await expect(page.getByTestId("bordfeed-credit")).toHaveCount(0);

    await setShowAttribution(page, true);
    await page.goto("/");
    await expect(page.getByTestId("bordfeed-credit")).toHaveCount(1);
  });

  // Windows high contrast replaces Payload's transparent and white colors.
  test("stays readable in forced colors", async ({ page }) => {
    await loginInBrowser(page);
    await page.emulateMedia({ forcedColors: "active" });

    const toggle = page.getByRole("button", {
      name: "Already have a Bordfeed API key?",
    });
    // Hiding it by color or opacity leaves a patch over the visible label.
    await expect
      .poll(async () => (await toggle.locator("span").boundingBox())?.width)
      .toBeLessThanOrEqual(1);

    await expect(page.getByLabel(CREDIT_LABEL)).toBeChecked();
    const box = page.locator(
      "#bordfeed-show-attribution + .checkbox-input__visuals"
    );
    const textColor = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "CanvasText";
      document.body.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    });
    await expect(
      box.locator(".checkbox-input__check .checkbox-input__mark")
    ).toHaveCSS("stroke", textColor);
    // Only a focused box may have the focus ring.
    await expect(box).toHaveCSS("outline-style", "none");
  });
});
