import type { CollectionConfig } from "payload";

import { denyAll, isAdmin } from "@/access/roles";
import {
  ALERT_FREQUENCIES,
  ALERT_SUBSCRIBER_STATUSES,
  EMPTY_JOB_ALERT_QUERY,
} from "@/lib/domain/job-vocab";
import { toOptions } from "@/lib/domain/options";

export const AlertSubscribers: CollectionConfig = {
  access: {
    create: denyAll,
    delete: isAdmin,
    read: isAdmin,
    update: isAdmin,
  },
  admin: { useAsTitle: "email" },
  authorship: false,
  fields: [
    { index: true, name: "email", required: true, type: "email", unique: true },
    {
      defaultValue: "pending",
      index: true,
      name: "status",
      options: toOptions(ALERT_SUBSCRIBER_STATUSES),
      required: true,
      type: "select",
    },
    {
      defaultValue: EMPTY_JOB_ALERT_QUERY,
      name: "query",
      type: "json",
    },
    {
      defaultValue: "weekly",
      name: "frequency",
      options: toOptions(ALERT_FREQUENCIES),
      required: true,
      type: "select",
    },
    {
      hidden: true,
      index: true,
      name: "confirmTokenHash",
      type: "text",
    },
    {
      hidden: true,
      index: true,
      name: "unsubscribeTokenHash",
      type: "text",
    },
    { name: "watermark", type: "date" },
    // Unused: watermark holds the same time. Kept until a later release drops
    // the column, so a rollback to the previous deployment still works.
    { admin: { hidden: true }, name: "lastSentAt", type: "date" },
    { name: "confirmedAt", type: "date" },
    // Consent snapshot recorded when a signup is submitted. Rows created
    // before these fields existed keep a null value rather than a guess.
    { admin: { readOnly: true }, name: "consentSource", type: "text" },
    { admin: { readOnly: true }, name: "consentText", type: "textarea" },
    { admin: { readOnly: true }, name: "firstConfirmedAt", type: "date" },
    { admin: { readOnly: true }, name: "consentConfirmedAt", type: "date" },
    { admin: { readOnly: true }, name: "pendingConsentSource", type: "text" },
    { admin: { readOnly: true }, name: "pendingConsentText", type: "textarea" },
    { admin: { readOnly: true }, name: "pendingSubscribedAt", type: "date" },
    { name: "subscribedAt", type: "date" },
    { name: "unsubscribedAt", type: "date" },
  ],
  slug: "alert-subscribers",
  versions: false,
};
