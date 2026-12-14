import { randomUUID } from "node:crypto";
import { sql } from "@payloadcms/db-postgres";
import type { CollectionBeforeChangeHook } from "payload";
import { ValidationError } from "payload";
import { jobApplyHref } from "@/lib/board/apply";
import { plainTextFromLexical } from "@/lib/board/plaintext";
import { slugify } from "@/lib/bordfeed/map-company";
import { relationId } from "./relation-id";

// Validate staff publication, including drafts promoted via a partial update.
// Background imports and expiry writes have their own rules.
export const preparePublication: CollectionBeforeChangeHook = async ({
  collection,
  data,
  originalDoc,
  req,
}) => {
  const job = { ...originalDoc, ...data };
  if (
    !req.user ||
    job._status !== "published" ||
    !["manual", "paid"].includes(job.origin)
  ) {
    return data;
  }
  const errors: { path: string; message: string }[] = [];
  if (!plainTextFromLexical(job.description)) {
    errors.push({
      path: "description",
      message: "Add a job description before publishing.",
    });
  }
  if (!jobApplyHref(job)) {
    errors.push({
      path: "applyUrl",
      message: "Enter an application URL or email before publishing.",
    });
  }
  const name = job.companyName?.trim();
  if (!name) {
    errors.push({ path: "companyName", message: "Enter the company name." });
  }
  if (errors.length) {
    throw new ValidationError({ collection: collection.slug, errors, req });
  }
  if (
    relationId(job.company) !== null ||
    originalDoc?._status === "published"
  ) {
    return data;
  }

  const base = slugify(name) || "company";
  // Concurrent posts for the same employer must see the first committed profile.
  const transactionID = await req.transactionID;
  if (transactionID !== undefined) {
    const transaction = req.payload.db.sessions[transactionID]?.db;
    if (!(transaction && "execute" in transaction)) {
      throw new Error("Missing company transaction");
    }
    await transaction.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`job-company:${base}`}))`
    );
  }
  const { docs } = await req.payload.find({
    collection: "companies",
    depth: 0,
    limit: 0,
    pagination: false,
    overrideAccess: false,
    req,
    where: { or: [{ slug: { equals: base } }, { name: { equals: name } }] },
  });
  const matches = docs.filter(
    (c) =>
      c.name.trim().toLowerCase() === name.toLowerCase() &&
      c.origin !== "bordfeed_sample"
  );
  if (matches.length > 1) {
    throw new ValidationError({
      collection: collection.slug,
      errors: [
        {
          path: "company",
          message:
            "Several companies share this name. Choose one before publishing.",
        },
      ],
      req,
    });
  }
  const company =
    matches[0] ??
    (await req.payload.create({
      collection: "companies",
      data: {
        name,
        origin: "manual",
        slug: docs.some((c) => c.slug === base)
          ? `${base}-${randomUUID().slice(0, 8)}`
          : base,
      },
      overrideAccess: false,
      req,
    }));
  data.company = company.id;
  return data;
};
