import type { Payload } from "payload";
import { afterEach, expect, test } from "vitest";

import { runAlertDigests } from "./digest";
import type { AlertSender, OutgoingEmail } from "./sender";
import { hashToken, unsubscribeTokenFor } from "./tokens";

const previousKey = process.env.RESEND_API_KEY;
const previousSecret = process.env.PAYLOAD_SECRET;

afterEach(() => {
  if (previousKey === undefined) {
    delete process.env.RESEND_API_KEY;
  } else {
    process.env.RESEND_API_KEY = previousKey;
  }
  if (previousSecret === undefined) {
    delete process.env.PAYLOAD_SECRET;
  } else {
    process.env.PAYLOAD_SECRET = previousSecret;
  }
});

const SECRET = "example-payload-secret-0123456789abcdef";
const SUBSCRIBER = { email: "ada@example.com", id: 42 };

function currentHash(): string {
  return hashToken(unsubscribeTokenFor(SUBSCRIBER, SECRET));
}

function readyPayload(
  update: Payload["update"],
  unsubscribeTokenHash = currentHash(),
  mailingAddress = "Example Board\n1 Main Street\nSpringfield"
): Payload {
  let subscriberReads = 0;
  return {
    find: (args: { collection: string }) => {
      if (args.collection === "jobs") {
        return {
          docs: [
            {
              companyName: "Example Co",
              id: "job-1",
              origin: "manual",
              publishedAt: "2026-10-20T09:00:00.000Z",
              slug: "example-role",
              title: "Example Role",
            },
          ],
          page: 1,
          totalDocs: 1,
          totalPages: 1,
        };
      }

      subscriberReads += 1;
      if (subscriberReads > 1) {
        return { docs: [], totalDocs: 0, totalPages: 0 };
      }
      return {
        docs: [
          {
            confirmedAt: "2026-10-01T00:00:00.000Z",
            email: "ada@example.com",
            frequency: "weekly",
            id: 42,
            query: {},
            status: "active",
            unsubscribeTokenHash,
            watermark: "2026-10-01T00:00:00.000Z",
          },
        ],
        totalDocs: 1,
        totalPages: 1,
      };
    },
    findGlobal: () => ({
      alerts: {
        defaultFrequency: "weekly",
        enabled: true,
        fromEmail: "alerts@board.example",
        fromName: "Example Board",
        mailingAddress,
      },
      name: "Example Board",
    }),
    logger: {
      error: () => undefined,
      fatal: () => undefined,
    },
    update,
  } as unknown as Payload;
}

test("markSent retries once after the digest email is sent", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  let updates = 0;
  let sends = 0;
  const sender: AlertSender = {
    send() {
      sends += 1;
      return Promise.resolve();
    },
  };
  const payload = readyPayload((() => {
    updates += 1;
    if (updates === 1) {
      return Promise.reject(new Error("db"));
    }
    return Promise.resolve({});
  }) as unknown as Payload["update"]);

  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });

  expect(sends).toBe(1);
  expect(updates).toBe(2);
  expect(result).toMatchObject({ failed: 0, sent: 1 });
});

test("a stale unsubscribe hash is stored before the digest is sent", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  const events: string[] = [];
  const sender: AlertSender = {
    send() {
      events.push("send");
      return Promise.resolve();
    },
  };
  const payload = readyPayload(
    ((args: { data: Record<string, unknown> }) => {
      events.push(
        args.data.unsubscribeTokenHash === currentHash() ? "hash" : "mark"
      );
      return Promise.resolve({});
    }) as unknown as Payload["update"],
    "hash-from-an-old-secret"
  );

  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });

  expect(events).toEqual(["hash", "send", "mark"]);
  expect(result).toMatchObject({ failed: 0, sent: 1 });
});

test("the digest email carries the mailing address", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  const sent: OutgoingEmail[] = [];
  const sender: AlertSender = {
    send(message) {
      sent.push(message);
      return Promise.resolve();
    },
  };
  const payload = readyPayload((() =>
    Promise.resolve({})) as unknown as Payload["update"]);

  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });

  expect(result).toMatchObject({ failed: 0, sent: 1 });
  expect(sent[0]?.html).toContain("1 Main Street");
  expect(sent[0]?.text).toContain("1 Main Street");
});

test("a digest is not sent without a mailing address", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  let sends = 0;
  let updates = 0;
  const sender: AlertSender = {
    send() {
      sends += 1;
      return Promise.resolve();
    },
  };
  const payload = readyPayload(
    (() => {
      updates += 1;
      return Promise.resolve({});
    }) as unknown as Payload["update"],
    currentHash(),
    "  \n\t "
  );

  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });

  expect(sends).toBe(0);
  expect(updates).toBe(0);
  expect(result).toEqual({ skipped: "not_ready" });
});

test("an older eligible job on a later page is included", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  const sent: OutgoingEmail[] = [];
  const sender: AlertSender = {
    send(message) {
      sent.push(message);
      return Promise.resolve();
    },
  };
  const payload = readyPayload((() =>
    Promise.resolve({})) as unknown as Payload["update"]);
  const originalFind = payload.find.bind(payload);
  const olderJob = {
    companyName: "Older Co",
    createdAt: "2026-10-05T09:00:00.000Z",
    id: 199,
    workplaceType: "remote",
    origin: "manual",
    publishedAt: "2026-10-05T09:00:00.000Z",
    slug: "older-role",
    title: "Older Role",
  };
  // biome-ignore lint/suspicious/noExplicitAny: test double reshapes pages
  (payload as any).find = (args: any) => {
    if (args.collection !== "jobs") {
      return Promise.resolve(originalFind(args)).then((response) => ({
        ...response,
        docs: response.docs.map((doc) => ({ ...doc, query: { remote: true } })),
      }));
    }
    expect(args.overrideAccess).toBe(false);
    expect(JSON.stringify(args.where)).toContain("publishedAt");
    expect(JSON.stringify(args.where)).toContain("createdAt");
    expect(args.pagination).toBe(false);
    if (args.where.and[0].id?.less_than === 200) {
      return { docs: [olderJob], page: 2, totalDocs: 2, totalPages: 2 };
    }
    return {
      docs: Array.from({ length: args.limit }, (_, i) => ({
        companyName: "Example Co",
        createdAt: "2026-10-20T09:00:00.000Z",
        id: 399 - i,
        workplaceType: i === 0 ? "remote" : "onsite",
        origin: "manual",
        publishedAt: "2026-10-20T09:00:00.000Z",
        slug: "example-role",
        title: "Example Role",
      })),
      page: 1,
      totalDocs: 2,
      totalPages: 2,
    };
  };

  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });

  expect(result).toMatchObject({ sent: 1 });
  expect(sent[0]?.text).toContain("Older Role");
  expect(sent[0]?.text).toContain("Example Role");
});

test("a digest is not sent when its unsubscribe link cannot be stored", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  let sends = 0;
  const sender: AlertSender = {
    send() {
      sends += 1;
      return Promise.resolve();
    },
  };
  const payload = readyPayload(
    (() => Promise.reject(new Error("db"))) as unknown as Payload["update"],
    "hash-from-an-old-secret"
  );

  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });

  expect(sends).toBe(0);
  expect(result).toMatchObject({ failed: 1, sent: 0 });
});

test("one shared job scan serves a batch without leaking across watermarks", async () => {
  process.env.RESEND_API_KEY = "re_test_fake";
  process.env.PAYLOAD_SECRET = SECRET;
  let jobFinds = 0;
  let subscriberReads = 0;
  const sentTo: string[] = [];
  const marked: number[] = [];
  const mkSub = (id: number, email: string, watermark: string) => ({
    confirmedAt: watermark,
    email,
    frequency: "weekly" as const,
    id,
    query: {},
    status: "active" as const,
    unsubscribeTokenHash: hashToken(unsubscribeTokenFor({ email, id }, SECRET)),
    watermark,
  });
  const subs = [
    mkSub(1, "early@example.com", "2026-10-01T00:00:00.000Z"),
    mkSub(2, "late@example.com", "2026-10-21T00:00:00.000Z"),
  ];
  const payload = {
    find: (args: { collection: string }) => {
      if (args.collection === "jobs") {
        jobFinds += 1;
        return {
          docs: [
            {
              companyName: "Example Co",
              createdAt: "2026-10-20T09:00:00.000Z",
              id: 7,
              origin: "manual",
              publishedAt: "2026-10-20T09:00:00.000Z",
              slug: "mid-role",
              title: "Mid Role",
            },
          ],
          page: 1,
          totalDocs: 1,
          totalPages: 1,
        };
      }
      subscriberReads += 1;
      return subscriberReads === 1
        ? { docs: subs, totalDocs: 2, totalPages: 1 }
        : { docs: [], totalDocs: 0, totalPages: 0 };
    },
    findGlobal: () => ({
      alerts: {
        defaultFrequency: "weekly",
        enabled: true,
        fromEmail: "alerts@board.example",
        fromName: "Example Board",
        mailingAddress: "Example Board\n1 Main Street\nSpringfield",
      },
      name: "Example Board",
    }),
    logger: { error: () => undefined, fatal: () => undefined },
    update: (args: { id: number; data: Record<string, unknown> }) => {
      if (args.data.watermark) {
        marked.push(args.id);
      }
      return Promise.resolve({});
    },
  } as unknown as Payload;
  const sender: AlertSender = {
    send(message) {
      sentTo.push(message.to);
      return Promise.resolve();
    },
  };
  const result = await runAlertDigests(payload, {
    now: new Date("2026-10-23T08:00:00.000Z"),
    sender,
  });
  // Job listed 2026-10-20: inside early watermark only. One jobs query total.
  expect(jobFinds).toBe(1);
  expect(sentTo).toEqual(["early@example.com"]);
  expect(marked).toEqual([1]);
  expect(result).toEqual({ due: 1, empty: 0, failed: 0, sent: 1 }); // late sub not yet due -> skip
});
