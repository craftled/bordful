// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { Bento } from "./bento";
import { FinalCta } from "./final-cta";
import { HOME_JOB_POSTING_CODE } from "./home-content";
import { TechStack } from "./tech-stack";

afterEach(() => {
  cleanup();
});

const STAR_LINK = /Star on GitHub/u;

const TITLES = [
  "Visitors come back on their own",
  "Your colors, not ours",
  "Found on Google from day one",
  "Employers pay to post",
];

test("bento renders each card for phones and for desktop", () => {
  render(<Bento />);

  for (const title of TITLES) {
    expect(screen.getAllByRole("heading", { name: title })).toHaveLength(2);
  }
});

test("the JobPosting sample wraps instead of clipping", () => {
  const { container } = render(<Bento />);
  const pre = container.querySelector("pre");

  expect(pre?.textContent).toBe(HOME_JOB_POSTING_CODE);
  expect(pre?.className).toContain("whitespace-pre-wrap");
  expect(pre?.className).not.toContain("overflow-x-auto");
});

test("the responsive stack presents all eight technologies once", () => {
  render(<TechStack />);
  expect(screen.getAllByRole("listitem")).toHaveLength(8);
  expect(screen.getByText("Tailwind CSS")).toBeTruthy();
});

test("final CTA has a phone close and the desktop band", () => {
  render(<FinalCta />);

  const getStarted = screen.getAllByRole("link", { name: "Get started" });
  expect(getStarted).toHaveLength(2);
  expect(getStarted[0]?.getAttribute("href")).toBe("/docs/deploy");
  expect(screen.getByRole("link", { name: STAR_LINK })).toBeTruthy();
});
