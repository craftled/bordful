import { afterEach, expect, test, vi } from "vitest";
import { cachedRead } from "./cache";

const keys = vi.hoisted(() => new Set<string>());
const tagCalls = vi.hoisted(() => [] as string[][]);
vi.mock("next/cache", () => ({
  unstable_cache: (
    load: () => Promise<string>,
    parts: string[],
    opts?: { tags?: string[] }
  ) => {
    keys.add(JSON.stringify(parts));
    tagCalls.push([...(opts?.tags ?? [])]);
    return load;
  },
}));
afterEach(() => {
  vi.unstubAllEnvs();
  keys.clear();
  tagCalls.length = 0;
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

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test("concurrent cache misses coalesce loader but preserve tags per request", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/db");
  const d = deferred<string>();
  const load = vi.fn(() => d.promise);
  const p1 = cachedRead(load, ["k"], ["jobs"]);
  const p2 = cachedRead(load, ["k"], ["jobs", "extra"]);
  expect(load).toHaveBeenCalledTimes(1);
  // unstable_cache invoked for every request with its own tags
  expect(tagCalls).toEqual([["jobs"], ["jobs", "extra"]]);
  d.resolve("v");
  await expect(p1).resolves.toBe("v");
  await expect(p2).resolves.toBe("v");
});

test("key and namespace isolation: different keys/db do not coalesce", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/a");
  const d = deferred<string>();
  const load = vi.fn(() => d.promise);
  const p1 = cachedRead(load, ["k1"], ["t"]);
  const p2 = cachedRead(load, ["k2"], ["t"]);
  expect(load).toHaveBeenCalledTimes(2);
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/b");
  const p3 = cachedRead(load, ["k1"], ["t"]);
  expect(load).toHaveBeenCalledTimes(3);
  d.resolve("v");
  await Promise.all([p1, p2, p3]);
});

test("failure is shared by waiters and entry cleared so retry re-runs loader", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/db");
  const err = new Error("boom");
  let n = 0;
  const load = vi.fn(() => {
    n += 1;
    return n === 1 ? Promise.reject(err) : Promise.resolve("ok");
  });
  const p1 = cachedRead(load, ["k"], ["t"]);
  const p2 = cachedRead(load, ["k"], ["t"]);
  await expect(p1).rejects.toBe(err);
  await expect(p2).rejects.toBe(err);
  expect(load).toHaveBeenCalledTimes(1);
  await expect(cachedRead(load, ["k"], ["t"])).resolves.toBe("ok");
  expect(load).toHaveBeenCalledTimes(2);
});

test("no stale in-flight reuse after settle ( sequential calls re-run loader via unstable_cache mock)", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/db");
  const load = vi.fn(() => Promise.resolve("v"));
  await cachedRead(load, ["k"], ["t"]);
  await cachedRead(load, ["k"], ["t"]);
  // Mock unstable_cache is pass-through, so inner loader runs again after
  // in-flight entry removed; real Next would serve this from its cache.
  expect(load).toHaveBeenCalledTimes(2);
});

test("build phase coalesces in-flight without unstable_cache", async () => {
  vi.stubEnv("DATABASE_URL", "postgres://u:p@localhost/db");
  vi.stubEnv("NEXT_PHASE", "phase-production-build");
  const d = deferred<string>();
  const load = vi.fn(() => d.promise);
  const p1 = cachedRead(load, ["k"], ["t"]);
  const p2 = cachedRead(load, ["k"], ["t"]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(tagCalls).toEqual([]);
  d.resolve("v");
  await expect(Promise.all([p1, p2])).resolves.toEqual(["v", "v"]);
});
