import { sql } from "@payloadcms/db-postgres";
import type {
  CollectionBeforeChangeHook,
  CollectionConfig,
  PayloadRequest,
} from "payload";
import { Forbidden } from "payload";

import { isAdmin, isAdminField } from "@/access/roles";
import { canAccessAdminPanel, usersRead, usersUpdate } from "@/access/users";
import { USER_ROLES } from "@/lib/domain/job-vocab";
import { toOptions } from "@/lib/domain/options";

interface TransactionSessions {
  sessions?: Record<
    string,
    { db: { execute: (query: ReturnType<typeof sql>) => Promise<unknown> } }
  >;
}

// Held until the create commits, so the next create counts this user. Without
// it, sign-ups sent together all see an empty table and all become admin.
async function lockUserCreation(req: PayloadRequest): Promise<void> {
  const id = await req.transactionID;
  const { sessions } = req.payload.db as unknown as TransactionSessions;
  const session = id === undefined ? undefined : sessions?.[String(id)];
  await session?.db.execute(
    sql`select pg_advisory_xact_lock(hashtext('bordful:users:create'))`
  );
}

const firstUserIsAdmin: CollectionBeforeChangeHook = async ({
  data,
  operation,
  req,
}) => {
  if (operation !== "create") {
    return data;
  }

  await lockUserCreation(req);

  const { totalDocs } = await req.payload.count({
    collection: "users",
    overrideAccess: true,
    req,
  });

  if (totalDocs === 0) {
    data.roles = ["admin"];
    return data;
  }

  // Only first-register creates a user over REST with nobody signed in. It
  // checked for an empty table before the lock, so check again here.
  if (req.payloadAPI === "REST" && !req.user) {
    throw new Forbidden(req.t);
  }

  return data;
};

export const Users: CollectionConfig = {
  access: {
    admin: canAccessAdminPanel,
    create: isAdmin,
    delete: isAdmin,
    read: usersRead,
    // Payload lets any signed-in user unlock any account by default.
    unlock: isAdmin,
    update: usersUpdate,
  },
  admin: { useAsTitle: "email" },
  auth: {
    cookies: { sameSite: "Lax", secure: true },
    lockTime: 600_000,
    maxLoginAttempts: 5,
    useAPIKey: true,
  },
  authorship: false,
  fields: [
    {
      access: { create: isAdminField, update: isAdminField },
      defaultValue: ["editor"],
      hasMany: true,
      name: "roles",
      options: toOptions(USER_ROLES),
      required: true,
      saveToJWT: true,
      type: "select",
    },
  ],
  hooks: { beforeChange: [firstUserIsAdmin] },
  slug: "users",
  versions: false,
};
