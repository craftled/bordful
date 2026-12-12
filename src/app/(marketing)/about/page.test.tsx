// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { BORDFEED_ABOUT_URL, GITHUB_URL } from "@/components/marketing/site";

import AboutPage from "./page";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-nonce": "test-nonce" }),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

test("marketing off rejects the about page", async () => {
  vi.stubEnv("BORDFUL_MARKETING", "false");

  await expect(AboutPage()).rejects.toThrow("NEXT_NOT_FOUND");
});

test("about states the Bordful and Bordfeed facts with official links", async () => {
  vi.stubEnv("BORDFUL_MARKETING", "true");
  vi.stubEnv("NEXT_PUBLIC_SERVER_URL", "https://bordful.example.com");

  render(await AboutPage());

  expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
    "open-source job board"
  );
  const copy = document.body.textContent;
  expect(copy).toContain(
    "MIT-licensed open-source job board software built with Next.js"
  );
  expect(copy).toContain("free to download");
  expect(copy).toContain("separate Craftled job data API");
  expect(copy).toContain(
    "works without Bordfeed when you publish jobs yourself"
  );

  const linkHrefs = screen
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));

  expect(linkHrefs).toContain(GITHUB_URL);
  expect(linkHrefs).toContain("https://craftled.com");
  expect(linkHrefs).toContain("https://opensource.org/license/mit");
  expect(new URL(BORDFEED_ABOUT_URL).origin).toBe("https://bordfeed.com");
  expect(linkHrefs).toContain(BORDFEED_ABOUT_URL);
  const inlineLinks = document.querySelectorAll("section p a");
  expect(inlineLinks).toHaveLength(4);
  for (const link of inlineLinks) {
    expect(link.classList.contains("underline")).toBe(true);
  }
});

test("about emits safe Bordful SoftwareApplication JSON-LD with the nonce", async () => {
  vi.stubEnv("BORDFUL_MARKETING", "true");
  vi.stubEnv("NEXT_PUBLIC_SERVER_URL", "https://bordful.example.com/");

  const { container } = render(await AboutPage());
  const script = container.querySelector('script[type="application/ld+json"]');

  expect(script).toBeTruthy();
  expect(script?.getAttribute("nonce")).toBe("test-nonce");

  const data = JSON.parse(script?.textContent ?? "") as Record<string, unknown>;

  expect(data).toMatchObject({
    "@context": "https://schema.org",
    "@id": "https://bordful.example.com/about#software-application",
    "@type": "SoftwareApplication",
    name: "Bordful",
    applicationCategory: "BusinessApplication",
    offers: {
      "@type": "Offer",
      price: 0,
      priceCurrency: "USD",
      url: GITHUB_URL,
    },
    operatingSystem: "Linux",
    sameAs: [GITHUB_URL],
    url: "https://bordful.example.com/about",
  });
  expect(data.sameAs).toEqual([GITHUB_URL]);
  expect(data).not.toHaveProperty("dateCreated");
  expect(data).not.toHaveProperty("dateModified");
  expect(data).not.toHaveProperty("aggregateRating");
  expect(data).not.toHaveProperty("review");
  expect(script?.textContent ?? "").not.toContain("<");
});
