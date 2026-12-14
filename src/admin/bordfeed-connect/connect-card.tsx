import { Banner } from "@payloadcms/ui";
import type { ServerProps } from "payload";
import type { JSX } from "react";
import { hasRole } from "@/access/roles";
import { isMarketingEnabled } from "@/config/flags";
import { boardHomePath } from "@/config/nav";
import { connectAdminDenial } from "@/lib/bordfeed/connect/admin";
import { registrationIsExpired } from "@/lib/bordfeed/connection-machine";
import { readConnection } from "@/lib/bordfeed/connection-store";
import { readSyncLimits } from "@/lib/bordfeed/sync-budget";
import { querySiteSettings } from "@/lib/read/queries";
import styles from "./connect-card.module.css";
import type { ConnectCardView } from "./connect-card-client";
import { ConnectCardClient } from "./connect-card-client";
import { Welcome } from "./welcome";

function emailOf(user: NonNullable<ServerProps["user"]>): string {
  if ("email" in user && typeof user.email === "string") {
    return user.email;
  }

  return "";
}

async function deniedFor(
  payload: ServerProps["payload"],
  user: NonNullable<ServerProps["user"]>
): Promise<boolean> {
  if (!connectAdminDenial(user)) {
    return false;
  }

  if (hasRole(user, "editor")) {
    return true;
  }

  const doc = await payload.findByID({
    collection: "users",
    depth: 0,
    id: user.id,
    overrideAccess: true,
  });
  return connectAdminDenial(doc) !== null;
}

export async function BordfeedConnectCard({
  payload,
  user,
}: ServerProps): Promise<JSX.Element | null> {
  if (!user) {
    return null;
  }

  const record = await readConnection(payload);
  if (await deniedFor(payload, user)) {
    return (
      <div
        className={styles.status}
        data-state={record.state}
        data-testid="bordfeed-connect-card"
      >
        <Banner>{`Bordfeed status: ${record.state}.`}</Banner>
      </div>
    );
  }

  const [settings, imported, limits, live] = await Promise.all([
    querySiteSettings(payload),
    payload.count({
      collection: "jobs",
      overrideAccess: true,
      where: { origin: { equals: "bordfeed" } },
    }),
    readSyncLimits(payload),
    payload.count({ collection: "jobs", overrideAccess: false }),
  ]);
  const view: ConnectCardView = {
    boardName: settings.name,
    email: emailOf(user),
    importedJobs: imported.totalDocs,
    jobsPerSync: limits.jobsPerSync,
    keyHint: record.keyHint,
    lastErrorMessage: record.lastError?.message ?? null,
    lastSyncAt: record.lastSyncAt,
    previousState: record.previousState,
    registrationExpired: registrationIsExpired(record, new Date()),
    showAttribution: record.showAttribution,
    state: record.state,
  };

  const card = <ConnectCardClient view={view} />;
  if (record.state !== "sample") {
    return card;
  }
  return (
    <>
      <Welcome
        branded={Boolean(settings.logoUrl)}
        canSample={!record.lastSyncAt}
        home={boardHomePath(isMarketingEnabled())}
        named={settings.name !== "Job Board"}
        published={live.totalDocs > 0}
        submissions={settings.postJob.enabled}
      />
      <details className={styles.integration}>
        <summary>Import jobs with Bordfeed (optional)</summary>
        {card}
      </details>
    </>
  );
}
