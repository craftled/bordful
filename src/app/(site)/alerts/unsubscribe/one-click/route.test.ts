import { beforeEach, expect, test, vi } from "vitest";

const unsubscribeByToken = vi.hoisted(() => vi.fn());

vi.mock("@payload-config", () => ({ default: {} }));
vi.mock("payload", () => ({ getPayload: () => Promise.resolve({}) }));
vi.mock("@/lib/alerts/subscribe", () => ({ unsubscribeByToken }));

const { GET, POST } = await import("./route");

function post(token: string): Promise<Response> {
  return POST(
    new Request(`http://x/alerts/unsubscribe/one-click?token=${token}`, {
      method: "POST",
    })
  );
}

beforeEach(() => {
  unsubscribeByToken.mockReset();
});

test("a known token unsubscribes with an empty 200", async () => {
  unsubscribeByToken.mockResolvedValue(true);
  const response = await post("known");
  expect(response.status).toBe(200);
  expect(await response.text()).toBe("");
  expect(unsubscribeByToken).toHaveBeenCalledTimes(1);
});

test("an unknown token does not claim success", async () => {
  unsubscribeByToken.mockResolvedValue(false);
  const response = await post("unknown");
  expect(response.status).toBe(404);
  expect(await response.text()).toBe("unknown token");
});

test("a missing token is rejected without unsubscribing", async () => {
  const response = await POST(
    new Request("http://x/alerts/unsubscribe/one-click", { method: "POST" })
  );
  expect(response.status).toBe(400);
  expect(unsubscribeByToken).not.toHaveBeenCalled();
});

test("GET redirects to the confirmation page without unsubscribing", async () => {
  const token = "a/b+c=?&d";
  const response = GET(
    new Request(
      `http://x/alerts/unsubscribe/one-click?token=${encodeURIComponent(token)}`
    )
  );
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe(
    `/alerts/unsubscribe?token=${encodeURIComponent(token)}`
  );
  expect(await response.text()).toBe("");
  expect(unsubscribeByToken).not.toHaveBeenCalled();
});

test("GET without a token redirects to the confirmation page", () => {
  const response = GET(new Request("http://x/alerts/unsubscribe/one-click"));
  expect(response.status).toBe(303);
  expect(response.headers.get("location")).toBe("/alerts/unsubscribe");
  expect(unsubscribeByToken).not.toHaveBeenCalled();
});
