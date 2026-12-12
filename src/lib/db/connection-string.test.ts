// biome-ignore lint/correctness/noUndeclaredDependencies: pg-connection-string is the parser pg uses for DATABASE_URL, so this checks what the adapter will see.
import { parse } from "pg-connection-string";
import { expect, test, vi } from "vitest";

import { pgConnectionString } from "./connection-string";

const databaseUrl = "postgresql://user:p%40ss@db.example.test/database";

test("the verify-full aliases become verify-full", () => {
  for (const mode of ["prefer", "require", "verify-ca"]) {
    const out = new URL(pgConnectionString(`${databaseUrl}?sslmode=${mode}`));
    expect(out.searchParams.get("sslmode")).toBe("verify-full");
    expect(out.hostname).toBe("db.example.test");
    expect(out.password).toBe("p%40ss");
    expect(out.pathname).toBe("/database");
  }
});

test("other query parameters survive", () => {
  const out = new URL(
    pgConnectionString(`${databaseUrl}?sslmode=require&channel_binding=require`)
  );
  expect(out.searchParams.get("channel_binding")).toBe("require");
  expect(out.searchParams.get("sslmode")).toBe("verify-full");
});

test("strings that need no change are returned as-is", () => {
  for (const input of [
    databaseUrl,
    `${databaseUrl}?sslmode=verify-full`,
    `${databaseUrl}?sslmode=disable`,
    `${databaseUrl}?sslmode=no-verify`,
    `${databaseUrl}?uselibpqcompat=true&sslmode=require`,
    "postgres://tomaslau@localhost:5432/bordful",
    "",
    "host=localhost dbname=bordful",
  ]) {
    expect(pgConnectionString(input)).toBe(input);
  }
});

test("pg parses the result without the sslmode warning", () => {
  const emit = vi
    .spyOn(process, "emitWarning")
    .mockImplementation(() => undefined);
  const config = parse(pgConnectionString(`${databaseUrl}?sslmode=require`));
  expect(config.ssl).toBeTruthy();
  expect(emit).not.toHaveBeenCalled();
  emit.mockRestore();
});
