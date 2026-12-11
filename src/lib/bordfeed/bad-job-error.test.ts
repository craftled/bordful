import { ValidationError } from "payload";
import { expect, test } from "vitest";

import { isBadJobError } from "./bad-job-error";

function pgError(code: string): Error {
  return new Error("Failed query", {
    cause: Object.assign(new Error("pg"), { code }),
  });
}

test("refused data is the job's fault", () => {
  expect(isBadJobError(new ValidationError({ errors: [] }))).toBe(true);
  expect(isBadJobError(pgError("22021"))).toBe(true);
  expect(isBadJobError(pgError("23505"))).toBe(true);
});

test("anything else ends the sync", () => {
  expect(isBadJobError(pgError("57P01"))).toBe(false);
  expect(isBadJobError(pgError("40001"))).toBe(false);
  expect(
    isBadJobError(Object.assign(new Error("x"), { code: "ECONNREFUSED" }))
  ).toBe(false);
  expect(isBadJobError(new Error("x"))).toBe(false);
  expect(isBadJobError("x")).toBe(false);
});
