import { existsSync } from "node:fs";

import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";

if (existsSync(".env")) {
  process.loadEnvFile(".env");
}

const databaseUrl = process.env.DATABASE_URL_TEST;
if (!databaseUrl) {
  throw new Error("DATABASE_URL_TEST is required for test:int");
}

const databaseName = new URL(databaseUrl).pathname.replace(/^\//u, "");
if (!(databaseName.endsWith("_int") || databaseName.endsWith("_test"))) {
  throw new Error(
    `DATABASE_URL_TEST database must end with _int or _test (${databaseName})`
  );
}

process.env.DATABASE_URL = databaseUrl;

const { getPayload, handleEndpoints } = await import("payload");
const { default: config } = await import("@payload-config");

const payload = await getPayload({ config });

const ORIGIN = payload.config.serverURL;
const ADMIN = "admin@example.com";
const EDITOR = "editor@example.com";
const PASSWORD = "Example-Passw0rd-123";

function post(path: string, body: unknown, jwt?: string) {
  const headers = new Headers({
    "content-type": "application/json",
    origin: ORIGIN,
  });
  if (jwt) {
    headers.set("authorization", `JWT ${jwt}`);
  }

  return handleEndpoints({
    config,
    request: new Request(`${ORIGIN}/api/users${path}`, {
      body: JSON.stringify(body),
      headers,
      method: "POST",
    }),
  });
}

function createUser(email: string, role: "admin" | "editor") {
  return payload.create({
    collection: "users",
    data: { email, password: PASSWORD, roles: [role] },
    overrideAccess: true,
  });
}

function login(email: string, password = PASSWORD) {
  return post("/login", { email, password });
}

async function signIn(email: string): Promise<string> {
  const response = await login(email);
  const body = (await response.json()) as { token: string };
  return body.token;
}

async function lockOut(email: string): Promise<void> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    // biome-ignore lint/performance/noAwaitInLoops: each failed attempt must land before the next.
    await login(email, "wrong-password");
  }

  expect((await login(email)).status).toBe(401);
}

beforeAll(async () => {
  await payload.db.migrateFresh({ forceAcceptWarning: true });
});

beforeEach(async () => {
  await payload.delete({
    collection: "users",
    overrideAccess: true,
    where: { id: { exists: true } },
  });
});

afterAll(async () => {
  await payload.destroy();
});

test("an editor cannot unlock a locked-out admin", async () => {
  await createUser(ADMIN, "admin");
  await createUser(EDITOR, "editor");
  const editor = await signIn(EDITOR);
  await lockOut(ADMIN);

  expect((await post("/unlock", { email: ADMIN }, editor)).status).toBe(403);
  expect((await login(ADMIN)).status).toBe(401);
});

test("an admin can unlock a locked-out editor", async () => {
  await createUser(ADMIN, "admin");
  await createUser(EDITOR, "editor");
  const admin = await signIn(ADMIN);
  await lockOut(EDITOR);

  expect((await post("/unlock", { email: EDITOR }, admin)).status).toBe(200);
  expect((await login(EDITOR)).status).toBe(200);
});

test("simultaneous first sign-ups create exactly one admin", async () => {
  const responses = await Promise.all(
    [1, 2, 3, 4].map((n) =>
      post("/first-register", {
        email: `first${n}@example.com`,
        password: PASSWORD,
        roles: ["admin"],
      })
    )
  );

  const statuses = responses.map((response) => response.status).sort();
  expect(statuses).toEqual([200, 403, 403, 403]);

  const users = await payload.find({
    collection: "users",
    overrideAccess: true,
  });
  expect(users.docs.map((user) => user.roles)).toEqual([["admin"]]);
});
