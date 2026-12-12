import { afterEach, expect, test, vi } from "vitest";
import { getSiteSettings } from "./index";

const { alerts } = vi.hoisted(() => ({
  alerts: {
    enabled: true,
    fromEmail: "sender@example.com",
    mailingAddress: "",
  },
}));
vi.mock("@payload-config", () => ({ default: {} }));
vi.mock("payload", () => ({
  getPayload: () => ({ findGlobal: () => ({ alerts }) }),
}));
vi.mock("next/cache", () => ({
  unstable_cache: (load: () => Promise<unknown>) => load,
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

test("public alerts visibility follows readiness across an upgrade", async () => {
  vi.stubEnv("RESEND_API_KEY", "re_test");
  expect((await getSiteSettings()).alerts.enabled).toBe(false);
  alerts.mailingAddress = "Example Street";
  expect((await getSiteSettings()).alerts.enabled).toBe(true);
  vi.stubEnv("RESEND_API_KEY", "");
  expect((await getSiteSettings()).alerts.enabled).toBe(false);
  expect(alerts.enabled).toBe(true);
});
