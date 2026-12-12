import type { Payload } from "payload";
import { expect, test } from "vitest";

import { emailBrand } from "@/emails/brand";
import { EMPTY_JOB_ALERT_QUERY } from "@/lib/domain/job-vocab";
import { DEFAULT_THEME_TOKENS } from "@/theme/tokens";

import { ALERT_CONSENT_SOURCE, ALERT_CONSENT_TEXT } from "./consent";
import type { AlertSender } from "./sender";
import {
  confirmSubscription,
  SUBSCRIBE_OK_MESSAGE,
  SUBSCRIBE_SEND_FAILED_MESSAGE,
  subscribeToAlerts,
  unsubscribeByToken,
} from "./subscribe";
import { hashToken } from "./tokens";

interface Row {
  confirmedAt?: string | null;
  confirmTokenHash?: string | null;
  consentSource?: string | null;
  consentText?: string | null;
  email: string;
  frequency: string;
  id: number;
  pendingSubscribedAt?: string | null;
  query: unknown;
  status: string;
  subscribedAt?: string | null;
  unsubscribedAt?: string | null;
  unsubscribeTokenHash?: string | null;
  updatedAt: string;
  watermark?: string | null;
}

function matches(
  row: Row,
  where: {
    and?: Record<string, { equals: unknown }>[];
    [key: string]: { equals: unknown } | unknown;
  }
): boolean {
  if (Array.isArray(where.and)) {
    return where.and.every((clause) =>
      matches(row, clause as { [key: string]: { equals: unknown } })
    );
  }

  for (const [field, condition] of Object.entries(where)) {
    if (
      field === "and" ||
      condition === null ||
      typeof condition !== "object"
    ) {
      continue;
    }
    if ("equals" in condition && row[field as keyof Row] !== condition.equals) {
      return false;
    }
  }
  return true;
}

function memoryPayload(seed: Row[]): Payload & { rows: Row[] } {
  const rows = seed.map((row) => ({ ...row }));
  let nextId = rows.reduce((highest, row) => Math.max(highest, row.id), 0) + 1;
  const payload = {
    create(args: { data: Omit<Row, "id" | "updatedAt"> }) {
      const row: Row = {
        ...args.data,
        id: nextId,
        updatedAt: new Date().toISOString(),
      };
      nextId += 1;
      rows.push(row);
      return Promise.resolve(row);
    },
    delete(args: { id: number }) {
      const index = rows.findIndex((row) => row.id === args.id);
      if (index >= 0) {
        rows.splice(index, 1);
      }
      return Promise.resolve(args);
    },
    find(args: { where: { [key: string]: { equals: unknown } } }) {
      const docs = rows.filter((row) => matches(row, args.where));
      return Promise.resolve({ docs, totalDocs: docs.length });
    },
    logger: {
      error: () => undefined,
      fatal: () => undefined,
    },
    rows,
    update(args: { data: Partial<Row>; id: number }) {
      const row = rows.find((item) => item.id === args.id);
      if (!row) {
        return Promise.reject(new Error("missing subscriber"));
      }
      Object.assign(row, args.data, { updatedAt: new Date().toISOString() });
      return Promise.resolve(row);
    },
  };
  return payload as unknown as Payload & { rows: Row[] };
}

function deps(sender: AlertSender) {
  return {
    brand: emailBrand(
      { logoUrl: null, name: "Example Board", theme: DEFAULT_THEME_TOKENS },
      "https://board.example",
      false
    ),
    fromEmail: "alerts@board.example",
    fromName: "Example Board",
    secret: "example-payload-secret-0123456789abcdef",
    sender,
  };
}

const input = {
  email: "ada@example.com",
  frequency: "weekly" as const,
  now: new Date("2026-10-23T08:00:00.000Z"),
  query: EMPTY_JOB_ALERT_QUERY,
};

test("a failed confirmation does not cool down the retry", async () => {
  const payload = memoryPayload([
    {
      email: "ada@example.com",
      frequency: "weekly",
      id: 7,
      query: EMPTY_JOB_ALERT_QUERY,
      status: "pending",
      updatedAt: new Date(input.now.getTime() - 11 * 60 * 1000).toISOString(),
    },
  ]);
  let calls = 0;
  const sender: AlertSender = {
    send() {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new Error("down"));
      }
      return Promise.resolve();
    },
  };

  const first = await subscribeToAlerts(payload, input, deps(sender));
  expect(first).toEqual({
    message: SUBSCRIBE_SEND_FAILED_MESSAGE,
    ok: false,
  });
  expect(payload.rows[0]?.status).toBe("pending");
  expect(payload.rows[0]?.updatedAt).toBe(
    new Date(input.now.getTime() - 11 * 60 * 1000).toISOString()
  );

  const second = await subscribeToAlerts(payload, input, deps(sender));
  expect(second).toEqual({ message: SUBSCRIBE_OK_MESSAGE, ok: true });
  expect(calls).toBe(2);
  expect(payload.rows[0]?.status).toBe("pending");
});

test("resubscribe after unsubscribe sends within the cooldown window", async () => {
  const payload = memoryPayload([
    {
      email: "ada@example.com",
      frequency: "weekly",
      id: 7,
      query: EMPTY_JOB_ALERT_QUERY,
      status: "unsubscribed",
      updatedAt: input.now.toISOString(),
    },
  ]);
  let calls = 0;
  const sender: AlertSender = {
    send() {
      calls += 1;
      return Promise.resolve();
    },
  };

  const result = await subscribeToAlerts(payload, input, deps(sender));
  expect(result).toEqual({ message: SUBSCRIBE_OK_MESSAGE, ok: true });
  expect(calls).toBe(1);
  expect(payload.rows[0]?.status).toBe("pending");
});

test("a failed first send removes the new pending row", async () => {
  const payload = memoryPayload([]);
  let calls = 0;
  const sender: AlertSender = {
    send() {
      calls += 1;
      if (calls === 1) {
        return Promise.reject(new Error("down"));
      }
      return Promise.resolve();
    },
  };

  const first = await subscribeToAlerts(payload, input, deps(sender));
  expect(first.ok).toBe(false);
  expect(payload.rows).toHaveLength(0);

  const second = await subscribeToAlerts(payload, input, deps(sender));
  expect(second.ok).toBe(true);
  expect(calls).toBe(2);
  expect(payload.rows).toHaveLength(1);
});

test("a signup persists the shared consent text and its own timestamp", async () => {
  const payload = memoryPayload([]);
  const sender: AlertSender = { send: () => Promise.resolve() };

  const result = await subscribeToAlerts(payload, input, deps(sender));

  expect(result.ok).toBe(true);
  expect(payload.rows[0]?.consentSource).toBe(ALERT_CONSENT_SOURCE);
  expect(payload.rows[0]?.consentText).toBe(ALERT_CONSENT_TEXT);
  expect(payload.rows[0]?.subscribedAt).toBe(input.now.toISOString());
  expect(payload.rows[0]?.unsubscribedAt ?? null).toBeNull();
});

function okSender(): AlertSender {
  return { send: () => Promise.resolve() };
}

test("resubscription preserves first confirmed consent and separates the pending attempt", async () => {
  const firstConfirmedAt = "2026-01-01T08:00:00.000Z";
  const payload = memoryPayload([
    {
      confirmedAt: firstConfirmedAt,
      consentSource: "alerts-form",
      consentText: "First confirmed text.",
      email: "ada@example.com",
      frequency: "weekly",
      id: 7,
      query: EMPTY_JOB_ALERT_QUERY,
      status: "unsubscribed",
      subscribedAt: "2025-12-01T08:00:00.000Z",
      unsubscribedAt: "2026-02-01T08:00:00.000Z",
      updatedAt: "2026-02-01T08:00:00.000Z",
    },
  ]);

  const result = await subscribeToAlerts(
    payload,
    { ...input, consentSource: "another-source" },
    deps(okSender())
  );

  expect(result.ok).toBe(true);
  expect(payload.rows[0]?.status).toBe("pending");
  expect(payload.rows[0]?.consentSource).toBe("alerts-form");
  expect(payload.rows[0]?.consentText).toBe("First confirmed text.");
  expect(payload.rows[0]?.confirmedAt).toBe(firstConfirmedAt);
  expect(payload.rows[0]?.pendingSubscribedAt).toBe(input.now.toISOString());
  expect(payload.rows[0]?.unsubscribedAt).toBe("2026-02-01T08:00:00.000Z");
});

test("confirmation clears unsubscribedAt and keeps the signup consent", async () => {
  const subscribedAt = "2026-10-01T08:00:00.000Z";
  const payload = memoryPayload([
    {
      consentSource: ALERT_CONSENT_SOURCE,
      consentText: ALERT_CONSENT_TEXT,
      confirmTokenHash: hashToken("confirm-token"),
      email: "ada@example.com",
      frequency: "weekly",
      id: 7,
      query: EMPTY_JOB_ALERT_QUERY,
      status: "pending",
      subscribedAt,
      unsubscribedAt: "2026-09-01T08:00:00.000Z",
      updatedAt: subscribedAt,
    },
  ]);

  const confirmed = await confirmSubscription(
    payload,
    "confirm-token",
    input.now
  );

  expect(confirmed).toBe(true);
  expect(payload.rows[0]?.status).toBe("active");
  expect(payload.rows[0]?.confirmedAt).toBe(input.now.toISOString());
  expect(payload.rows[0]?.watermark).toBe(input.now.toISOString());
  expect(payload.rows[0]?.subscribedAt).toBe(subscribedAt);
  expect(payload.rows[0]?.consentText).toBe(ALERT_CONSENT_TEXT);
  expect(payload.rows[0]?.unsubscribedAt).toBeNull();
});

test("unsubscribe stamps once and a repeat keeps the first stamp", async () => {
  const firstStamp = new Date("2026-11-01T08:00:00.000Z");
  const laterStamp = new Date("2026-12-01T08:00:00.000Z");
  const payload = memoryPayload([
    {
      email: "ada@example.com",
      frequency: "weekly",
      id: 7,
      query: EMPTY_JOB_ALERT_QUERY,
      status: "active",
      subscribedAt: input.now.toISOString(),
      unsubscribeTokenHash: hashToken("unsubscribe-token"),
      updatedAt: input.now.toISOString(),
    },
  ]);

  expect(
    await unsubscribeByToken(payload, "unsubscribe-token", firstStamp)
  ).toBe(true);
  expect(payload.rows[0]?.status).toBe("unsubscribed");
  expect(payload.rows[0]?.unsubscribedAt).toBe(firstStamp.toISOString());

  expect(
    await unsubscribeByToken(payload, "unsubscribe-token", laterStamp)
  ).toBe(true);
  expect(payload.rows[0]?.unsubscribedAt).toBe(firstStamp.toISOString());
  expect(await unsubscribeByToken(payload, "missing", laterStamp)).toBe(false);
});

test("repeat signup cannot move an active subscriber into pending cleanup", async () => {
  const active = {
    email: input.email,
    frequency: "weekly",
    id: 12,
    query: input.query,
    status: "active",
    confirmedAt: input.now.toISOString(),
    updatedAt: input.now.toISOString(),
  };
  const payload = memoryPayload([active]);
  const sender: AlertSender = {
    send: () => Promise.reject(new Error("Unexpected confirmation")),
  };
  expect(await subscribeToAlerts(payload, input, deps(sender))).toEqual({
    message: SUBSCRIBE_OK_MESSAGE,
    ok: true,
  });
  expect(payload.rows).toEqual([active]);
});
