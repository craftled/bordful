import { expect, test } from "vitest";
import { scrollEdges } from "./filter-scroll-row";

function fake(scrollLeft: number, scrollWidth = 500, clientWidth = 200) {
  return { clientWidth, scrollLeft, scrollWidth } as HTMLElement;
}

test("more content at start shows only the end cue", () => {
  expect(scrollEdges(fake(0))).toEqual({ moreEnd: true, moreStart: false });
});
test("middle shows both cues, end shows only start, fitting content shows none", () => {
  expect(scrollEdges(fake(100))).toEqual({ moreEnd: true, moreStart: true });
  expect(scrollEdges(fake(300))).toEqual({ moreEnd: false, moreStart: true });
  expect(scrollEdges(fake(0, 200, 200))).toEqual({
    moreEnd: false,
    moreStart: false,
  });
});
