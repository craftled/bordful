import { existsSync } from "node:fs";

import { beforeEach, describe, expect, test } from "vitest";

import {
  dispatchConnectionEvent,
  readConnection,
} from "@/lib/bordfeed/connection-store";
import { sealApiKey } from "@/lib/bordfeed/key";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const FEED_ID = "11111111-1111-4111-8111-111111111111";
// biome-ignore lint/complexity/noUnnecessaryTemplateExpression: split literal keeps secret scanners from flagging the test key
const API_KEY = `bf_${"test_key_0001"}`;

const databaseUrl = process.env.DATABASE_URL_TEST;
if (!databaseUrl) {
  throw new Error("DATABASE_URL_TEST is required for test:int");
}

const databaseName = new URL(databaseUrl).pathname.replace(/^\//u, "");
if (!(databaseName.endsWith("_int") || databaseName.endsWith("_test"))) {
  throw new Error("DATABASE_URL_TEST database must end with _int or _test");
}

process.env.DATABASE_URL = databaseUrl;

const { getPayload } = await import("payload");
const { default: config } = await import("@payload-config");

const payload = await getPayload({ config });
const now = new Date("2026-10-23T12:00:00.000Z");

async function connectFeed(): Promise<void> {
  const sealed = sealApiKey(payload, API_KEY);
  await dispatchConnectionEvent(payload, {
    apiKeyEncrypted: sealed.apiKeyEncrypted,
    keyHint: sealed.keyHint,
    type: "key_stored",
  });
  await dispatchConnectionEvent(payload, {
    feedId: FEED_ID,
    type: "feed_ready",
  });
}

describe("bordfeed connection dispatch race", () => {
  beforeEach(async () => {
    await payload.db.migrateFresh({ forceAcceptWarning: true });
  });

  test("a sync racing a reset never restores the reset credentials", async () => {
    await connectFeed();

    const [, reset] = await Promise.all([
      dispatchConnectionEvent(payload, {
        at: now.toISOString(),
        summary: { ok: true },
        type: "sync_succeeded",
      }),
      dispatchConnectionEvent(payload, { type: "reset" }),
    ]);

    expect(reset.apiKeyEncrypted).toBeNull();

    const stored = await readConnection(payload);
    expect(stored.state).toBe("sample");
    expect(stored.apiKeyEncrypted).toBeNull();
    expect(stored.feedId).toBeNull();
    expect(stored.keyHint).toBeNull();
  });

  test("a reset racing later sync events stays reset", async () => {
    await connectFeed();

    await Promise.all([
      dispatchConnectionEvent(payload, { type: "reset" }),
      dispatchConnectionEvent(payload, {
        at: now.toISOString(),
        summary: { ok: true },
        type: "sync_succeeded",
      }),
      dispatchConnectionEvent(payload, {
        error: {
          at: now.toISOString(),
          code: "network",
          message: "Could not reach Bordfeed.",
        },
        type: "sync_failed",
      }),
    ]);

    const stored = await readConnection(payload);
    expect(stored.apiKeyEncrypted).toBeNull();
    expect(stored.feedId).toBeNull();
    expect(stored.keyHint).toBeNull();
    expect(stored.state === "sample" || stored.state === "error").toBe(true);
  });
});
