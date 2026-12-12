import { expect, test } from "vitest";

import { DEPLOY_URL } from "./links";

test("self-hosting guide points to the local deploy docs", () => {
  expect(DEPLOY_URL).toBe("/docs/deploy");
});
