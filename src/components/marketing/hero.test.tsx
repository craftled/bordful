// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { AdminPreview } from "./admin-preview";
import { Hero } from "./hero";

const LIVE_DEMO = /Live demo/u;
const COPY_PROMPT = /Copy AI setup prompt/u;
const OPTIONAL_SERVICES = /Stripe and Resend are optional/u;

afterEach(() => {
  cleanup();
});

test("homepage hero orders Get started, Live demo, then Copy AI setup prompt", () => {
  const { container } = render(<Hero />);

  const getStarted = screen.getByRole("link", { name: "Get started" });
  const demo = screen.getByRole("link", { name: LIVE_DEMO });
  expect(screen.getByRole("button", { name: COPY_PROMPT })).toBeTruthy();

  expect(getStarted.getAttribute("href")).toBe("/docs/deploy");
  expect(demo.getAttribute("href")).toBe("/jobs");
  const labels = [...container.querySelectorAll("a, button")].map(
    (el) => el.textContent?.trim() ?? ""
  );
  const indexOfLabel = (pattern: RegExp) =>
    labels.findIndex((label) => pattern.test(label));
  expect(labels.indexOf("Get started") < indexOfLabel(LIVE_DEMO)).toBe(true);
  expect(indexOfLabel(LIVE_DEMO) < indexOfLabel(COPY_PROMPT)).toBe(true);
  // Primary carries the filled button treatment; demo is the outline.
  expect(getStarted.className).toContain("marketing-deploy");
  expect(demo.className).toContain("border");
});

test("hero reassures about accounts, sources, costs and customization early", () => {
  render(<Hero />);

  for (const text of [
    "No Bordful account to start",
    "Where jobs come from",
    "Hosting is the main cost",
    "Make it your own",
  ]) {
    expect(screen.getByText(text)).toBeTruthy();
  }
  expect(screen.getByText(OPTIONAL_SERVICES)).toBeTruthy();
});

test("admin preview shows the supplied 1280x840 screenshot with alt text", () => {
  render(<AdminPreview />);

  expect(
    screen.getByRole("heading", { name: "Your first steps in the dashboard" })
  ).toBeTruthy();
  const image = screen.getByAltText("Screenshot of the Bordful admin");
  expect(image.getAttribute("src")).toBe("/admin-preview.png");
  expect(image.getAttribute("width")).toBe("1280");
  expect(image.getAttribute("height")).toBe("840");
});
