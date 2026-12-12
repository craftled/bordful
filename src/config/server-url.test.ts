import { expect, test } from "vitest";

import { resolveServerUrl } from "./server-url";

test("prefers NEXT_PUBLIC_SERVER_URL and strips one trailing slash", () => {
  expect(
    resolveServerUrl({ NEXT_PUBLIC_SERVER_URL: "http://localhost:3100/" })
  ).toBe("http://localhost:3100");
});

test("falls back to localhost", () => {
  expect(resolveServerUrl({})).toBe("http://localhost:3000");
});
