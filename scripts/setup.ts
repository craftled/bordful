import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  existsSync,
  linkSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

interface Setup {
  ask: (question: string, hidden?: boolean) => Promise<string>;
  checkConnection: (connectionString: string) => Promise<void>;
  cwd: string;
  log: (message: string) => void;
  run: (args: string[]) => void;
}

const YES = /^y(?:es)?$/iu;
const UNSAFE = /[\s$#]/u;
export function databaseUrl(input: string) {
  const url = URL.parse(input.trim());
  if (
    !(
      url &&
      ["postgres:", "postgresql:"].includes(url.protocol) &&
      url.hostname
    ) ||
    url.pathname.length < 2 ||
    url.hash ||
    UNSAFE.test(input.trim())
  ) {
    throw new Error(
      "Enter a postgres://user:password@host:port/database URL. Percent-encode special characters in credentials."
    );
  }
  return url.href;
}

async function verifyDatabase(connectionString: string) {
  const { default: pg } = await import("pg");
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 5000,
  });
  try {
    await client.connect();
    const { rows } = await client.query("SHOW server_version_num");
    if (Math.floor(Number(rows[0].server_version_num) / 10_000) !== 17) {
      throw new Error("version");
    }
  } catch (cause) {
    throw new Error(
      "Could not verify PostgreSQL 17. Check the server version, database name, host, port and credentials.",
      { cause }
    );
  } finally {
    await client.end();
  }
}

export async function runSetup({ cwd, ask, checkConnection, run, log }: Setup) {
  const path = join(cwd, ".env");
  if (existsSync(path)) {
    log(
      "Keeping your existing .env. To continue a local install, check DATABASE_URL, run bun run payload migrate and then bun run dev."
    );
    return;
  }
  const example = readFileSync(join(cwd, ".env.example"), "utf8");
  run(["install", "--frozen-lockfile"]);
  const url = databaseUrl(
    await ask(
      "Paste the URL of an empty PostgreSQL 17 database (hidden): ",
      true
    )
  );
  await checkConnection(url);
  const target = new URL(url);
  const consent = await ask(
    `Create .env and run migrations on ${target.host}${target.pathname}? [y/N] `
  );
  if (!YES.test(consent.trim())) {
    return;
  }
  const samples = await ask(
    "Load up to 20 public sample jobs from Bordfeed at startup? [y/N] "
  );
  const values: Record<string, string> = {
    DATABASE_URL: url,
    PAYLOAD_SECRET: randomBytes(32).toString("hex"),
    CRON_SECRET: randomBytes(32).toString("hex"),
    BORDFUL_SEED_SAMPLES: String(YES.test(samples.trim())),
  };
  const content = example.replace(
    /^(?<key>DATABASE_URL|PAYLOAD_SECRET|CRON_SECRET|BORDFUL_SEED_SAMPLES)=.*$/gmu,
    (_, key: string) => `${key}=${values[key]}`
  );
  // Publish only a complete file. An existing .env always wins, even if
  // another setup finished while the user was answering the prompts.
  const pending = join(cwd, `.env.setup-${randomBytes(16).toString("hex")}`);
  writeFileSync(pending, content, { flag: "wx", mode: 0o600 });
  try {
    linkSync(pending, path);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "EEXIST") {
      log(
        "Another .env appeared during setup. Kept it unchanged and skipped migrations."
      );
      return;
    }
    throw error;
  } finally {
    unlinkSync(pending);
  }
  run(["run", "payload", "migrate"]);
  log(
    "Run bun run dev, then create the first administrator at http://localhost:3000/admin before sharing the board. Preview it at http://localhost:3000/."
  );
}

async function promptUser(question: string, hidden = false) {
  const output = hidden
    ? new Writable({
        write(_chunk, _encoding, done) {
          done();
        },
      })
    : process.stdout;
  const input = createInterface({
    input: process.stdin,
    output,
    terminal: true,
  });
  try {
    if (hidden) {
      process.stdout.write(question);
    }
    return await input.question(hidden ? "" : question);
  } finally {
    input.close();
    if (hidden) {
      process.stdout.write("\n");
    }
  }
}

function main() {
  const [major, minor = 0, patch = 0] = process.versions.node
    .split(".")
    .map(Number);
  if (major !== 26 || minor < 13 || (minor === 13 && patch < 1)) {
    throw new Error(
      "Use Node.js 26.13.1 or later in the 26 line (see .nvmrc)."
    );
  }
  if (!process.stdin.isTTY) {
    throw new Error("Run bun run setup in an interactive terminal.");
  }
  if (process.env.DATABASE_URL && !existsSync(".env")) {
    throw new Error(
      "Unset DATABASE_URL in your shell before creating a new local .env."
    );
  }
  return runSetup({
    cwd: process.cwd(),
    ask: promptUser,
    checkConnection: verifyDatabase,
    log: console.log,
    run(args) {
      const result = spawnSync("bun", args, { stdio: "inherit" });
      if (result.status !== 0) {
        throw new Error(`Fix the error above and retry bun ${args.join(" ")}.`);
      }
    },
  });
}
if (import.meta.main) {
  try {
    await main();
  } catch (error) {
    console.error(
      error instanceof Error ? error.message : "Local setup failed."
    );
    process.exitCode = 1;
  }
}
