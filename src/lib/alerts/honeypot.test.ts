import { expect, test } from "vitest";

import { HONEYPOT_FIELD, isHoneypotFilled } from "./honeypot";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) {
    data.set(key, value);
  }
  return data;
}

test("isHoneypotFilled is false when the field is absent or blank", () => {
  expect(isHoneypotFilled(form({ email: "a@example.com" }))).toBe(false);
  expect(isHoneypotFilled(form({ [HONEYPOT_FIELD]: "" }))).toBe(false);
  expect(isHoneypotFilled(form({ [HONEYPOT_FIELD]: "   " }))).toBe(false);
});

test("isHoneypotFilled is true when a bot fills the field", () => {
  expect(
    isHoneypotFilled(form({ [HONEYPOT_FIELD]: "https://spam.example" }))
  ).toBe(true);
});
