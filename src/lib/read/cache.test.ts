import { afterEach, expect, test, vi } from "vitest";
import { cachedRead } from "./cache";

const keys = vi.hoisted(() => new Set<string>());
vi.mock("next/cache", () => ({
  unstable_cache: (load: () => Promise<string>, parts: string[]) => {
    keys.add(JSON.stringify(parts));
    return load;
  },
}));
afterEach(() => {
  vi.unstubAllEnvs();
  keys.clear();
});
test("switching databases isolates identical reads and keeps credentials out of keys", async () => {
  function read(db: string) {
    vi.stubEnv("DATABASE_URL", `postgres://user:private@localhost/${db}`);
    return cachedRead(
      () => Promise.resolve(db),
      ["listPublishedJobs"],
      ["jobs"]
    );
  }
  await read("one");
  await read("one");
  await read("two");
  expect(keys.size).toBe(2);
  expect([...keys].join("")).not.toContain("private");
});
