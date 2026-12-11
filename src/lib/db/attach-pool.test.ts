import { expect, test } from "vitest";

import { attachPayloadPool } from "./attach-pool";

test("attachPayloadPool attaches the adapter's pool", () => {
  const pool = { on: () => undefined, options: { idleTimeoutMillis: 5000 } };
  const attached: unknown[] = [];

  expect(attachPayloadPool({ pool }, (value) => attached.push(value))).toBe(
    true
  );
  expect(attached).toEqual([pool]);
});

test("attachPayloadPool skips an adapter without a pool", () => {
  const attached: unknown[] = [];
  const attach = (value: unknown) => attached.push(value);

  expect(attachPayloadPool({}, attach)).toBe(false);
  expect(attachPayloadPool({ pool: undefined }, attach)).toBe(false);
  expect(attachPayloadPool(null, attach)).toBe(false);
  expect(attached).toEqual([]);
});
