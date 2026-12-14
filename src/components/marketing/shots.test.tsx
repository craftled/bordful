// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SHOTS, ThemedImage } from "./shots";

afterEach(cleanup);

test.each([
  ["desktop", "(width < 48rem)"],
  ["mobile", "(width >= 48rem)"],
  ["all", null],
] as const)(
  "the %s hero prioritizes the matching screenshot",
  (priority, hiddenMedia) => {
    const { container } = render(
      <ThemedImage alt="Board" name="boardLight" priority={priority} />
    );
    const image = container.querySelector("picture img");
    expect(image?.getAttribute("loading")).toBe("eager");
    expect(image?.getAttribute("fetchpriority")).toBe("high");
    expect(image?.getAttribute("src")).toBe(SHOTS.boardLight.src);
    expect(
      container
        .querySelector('source[media="(prefers-color-scheme: dark)"]')
        ?.getAttribute("srcset")
    ).toBe(SHOTS.boardDark.src);
    const placeholder = container.querySelector('source[srcset^="data:"]');
    expect(placeholder?.getAttribute("media") ?? null).toBe(hiddenMedia);
  }
);

test("secondary screenshots stay lazy", () => {
  const { container } = render(<ThemedImage alt="Board" name="boardLight" />);
  expect(container.querySelectorAll('img[loading="lazy"]')).toHaveLength(2);
  expect(container.querySelector('[fetchpriority="high"]')).toBeNull();
});
