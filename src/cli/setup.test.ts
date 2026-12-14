import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { expect, test, vi } from "vitest";
import { databaseUrl, runSetup } from "../../scripts/setup";

const url = "postgres://user:secret@localhost/board";
function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "bordful-setup-"));
  writeFileSync(join(cwd, ".env.example"), readFileSync(".env.example"));
  const path = join(cwd, ".env");
  const options = {
    cwd,
    ask: vi.fn(async () => "y").mockResolvedValueOnce(url),
    checkConnection: vi.fn(async () => Promise.resolve()),
    run: vi.fn(),
    log: vi.fn(),
  };
  return {
    options,
    path,
    [Symbol.dispose]() {
      rmSync(cwd, { recursive: true });
    },
  };
}
test("a new board migrates only after checking PostgreSQL and generating private configuration", async () => {
  using setup = fixture();
  const { options, path } = setup;
  await runSetup(options);
  const env = parseEnv(readFileSync(path, "utf8"));
  expect(env.DATABASE_URL).toBe(url);
  expect(env.PAYLOAD_SECRET).toHaveLength(64);
  expect(env.CRON_SECRET).not.toBe(env.PAYLOAD_SECRET);
  expect(env.BORDFUL_SEED_SAMPLES).toBe("true");
  expect(statSync(path).mode % 0o1000).toBe(0o600);
  expect(options.checkConnection).toHaveBeenCalledWith(url);
  expect(options.run).toHaveBeenLastCalledWith(["run", "payload", "migrate"]);
  expect(JSON.stringify(options.ask.mock.calls)).not.toContain("secret");
});
test("existing configuration stays untouched", async () => {
  using setup = fixture();
  writeFileSync(setup.path, "keep");
  await runSetup(setup.options);
  expect(readFileSync(setup.path, "utf8")).toBe("keep");
  expect(setup.options.run).not.toHaveBeenCalled();
});
test("database failure leaves no configuration or migrations", async () => {
  using setup = fixture();
  setup.options.checkConnection.mockRejectedValueOnce(new Error("offline"));
  await expect(runSetup(setup.options)).rejects.toThrow("offline");
  expect(existsSync(setup.path)).toBe(false);
  expect(setup.options.run).toHaveBeenCalledTimes(1);
});
test.each([
  "mysql://host/db",
  "postgres:///missing",
  "postgres://host/",
  "postgres://host/db\nBAD=x",
])("rejects invalid URL %s", (input) => {
  expect(() => databaseUrl(input)).toThrow();
});

test("a concurrent setup cannot overwrite configuration or run migrations", async () => {
  using setup = fixture();
  setup.options.checkConnection.mockImplementationOnce(async () => {
    writeFileSync(setup.path, "other setup");
    await Promise.resolve();
  });
  await runSetup(setup.options);
  expect(readFileSync(setup.path, "utf8")).toBe("other setup");
  expect(setup.options.run).toHaveBeenCalledTimes(1);
});
