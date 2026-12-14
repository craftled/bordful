import path from "node:path";
import { fileURLToPath } from "node:url";

import { postgresAdapter } from "@payloadcms/db-postgres";
import { lexicalEditor } from "@payloadcms/richtext-lexical";
import { sharpTransformer } from "@payloadcms/transformer-sharp";
import type { Payload } from "payload";
import { buildConfig } from "payload";
import sharp from "sharp";
import { collections } from "./collections";
import { resolvePayloadSecret } from "./config/payload-secret";
import { resolveServerUrl } from "./config/server-url";
import { globals } from "./globals";
import { bordfeedSyncTask } from "./jobs/bordfeed-sync";
import { expireJobsTask } from "./jobs/expire-job";
import { sendAlertsTask } from "./jobs/send-alerts";
import { ensureSampleJobs } from "./lib/bordfeed/sample";
import { stripDashes } from "./lib/codegen/strip-dashes";
import { pgConnectionString } from "./lib/db/connection-string";
import { ensureInstallId } from "./lib/install/install-id";
import { migrations } from "./migrations";

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);
const serverURL = resolveServerUrl();
const secret = resolvePayloadSecret();

async function ensureInstallIdSafely(payload: Payload): Promise<void> {
  try {
    await ensureInstallId(payload);
  } catch (error) {
    payload.logger.warn(
      { err: error },
      "Could not ensure the install id. The database may not be migrated yet."
    );
  }
}

export default buildConfig({
  admin: {
    avatar: "default",
    components: {
      beforeDashboard: [
        "/admin/bordfeed-connect/connect-card#BordfeedConnectCard",
        "/admin/components/update-notice#UpdateNotice",
      ],
      views: {
        createFirstUser: {
          Component: "/admin/components/create-first-user#CreateFirstUser",
        },
        forgot: {
          Component: "/admin/components/forgot-password#ForgotPassword",
        },
      },
    },
    importMap: { baseDir: path.resolve(dirname) },
    meta: { titleSuffix: " | Bordful" },
    user: "users",
  },
  cli: { commands: { bordful: "./cli/bordful.js#bordfulCommand" } },
  collections,
  cors: [serverURL],
  csrf: [serverURL],
  db: postgresAdapter({
    migrationDir: path.resolve(dirname, "migrations"),
    pool: {
      // Payload checks slug uniqueness outside the write transaction. Leave
      // room for those reads during batch posts and bound waits under overload.
      max: 20,
      connectionTimeoutMillis: 10_000,
      connectionString: pgConnectionString(process.env.DATABASE_URL ?? ""),
    },
    prodMigrations: migrations,
    push: false,
  }),
  defaultDepth: 1,
  editor: lexicalEditor(),
  globals,
  graphQL: { disable: true },
  jobs: {
    access: {
      cancel: () => false,
      queue: () => false,
      run: () => false,
    },
    tasks: [bordfeedSyncTask, expireJobsTask, sendAlertsTask],
  },
  maxDepth: 3,
  onInit: async (payload) => {
    // `next build` boots Payload too. Seeding there would call Bordfeed from
    // the build machine and bake the board into the data cache.
    if (process.env.NEXT_PHASE === "phase-production-build") {
      return;
    }

    await ensureInstallIdSafely(payload);
    try {
      await ensureSampleJobs(payload, { signal: AbortSignal.timeout(8000) });
    } catch (error) {
      payload.logger.warn(
        { err: error },
        "Could not ensure sample jobs. The board will retry on the next boot."
      );
    }
  },
  secret,
  serverURL,
  telemetry: false,
  typescript: {
    outputFile: path.resolve(dirname, "payload-types.ts"),
    postProcess: [({ compiledTypes }) => stripDashes(compiledTypes)],
  },
  upload: {
    limits: { fileSize: 5_000_000 },
    transformers: [
      sharpTransformer({
        collections: {
          media: {
            variants: [
              { height: 96, name: "thumb", width: 96 },
              { name: "card", width: 320 },
              { height: 630, name: "og", width: 1200 },
            ],
          },
        },
        sharp,
      }),
    ],
  },
});
