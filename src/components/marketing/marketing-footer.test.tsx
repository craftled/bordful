// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";

import { MarketingFooter } from "./marketing-footer";

afterEach(() => {
  cleanup();
});

test("marketing footer credits Craftled", () => {
  render(<MarketingFooter />);
  expect(
    screen.getByRole("link", { name: "Craftled" }).getAttribute("href")
  ).toBe("https://craftled.com/");
  expect(screen.getByText("Built by")).toBeTruthy();
  expect(screen.getByText("Standing on the shoulders of giants.")).toBeTruthy();
});

test("marketing footer links to the alternatives hub", () => {
  render(<MarketingFooter />);

  expect(
    screen.getByRole("link", { name: "Alternatives" }).getAttribute("href")
  ).toBe("/alternatives");
});

test("footer separates legal links from social profiles", () => {
  render(<MarketingFooter />);
  const legal = screen.getByRole("navigation", { name: "Legal" });
  const connect = screen.getByRole("navigation", { name: "Connect" });
  expect(legal.contains(screen.getByRole("link", { name: "Privacy" }))).toBe(
    true
  );
  expect(connect.contains(screen.getByRole("link", { name: "GitHub" }))).toBe(
    true
  );
  expect(
    screen.getByRole("link", { name: "Bordful home" }).getAttribute("href")
  ).toBe("/");
});
