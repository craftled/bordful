// @vitest-environment jsdom

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { SHOTS, ThemedImage } from "./shots";

afterEach(cleanup);

test("the hero lets CSS hide the inactive variant without starting a second fetch", () => {
  const { container } = render(
    <ThemedImage alt="Board" name="boardLight" priority />
  );
  const images = container.querySelectorAll(
    'img[fetchpriority="high"][loading="lazy"]'
  );
  expect([...images].map((image) => image.getAttribute("src"))).toEqual([
    SHOTS.boardLight.src,
    SHOTS.boardDark.src,
  ]);
  expect(images[0]?.classList.contains("dark:hidden")).toBe(true);
  expect(images[1]?.classList.contains("dark:block")).toBe(true);
});

test("secondary screenshots stay lazy", () => {
  const { container } = render(<ThemedImage alt="Board" name="boardLight" />);
  expect(container.querySelectorAll('img[loading="lazy"]')).toHaveLength(2);
  expect(container.querySelector('[fetchpriority="high"]')).toBeNull();
});
