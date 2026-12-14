import type { Payload } from "payload";

import { isMarketingEnabled } from "@/config/flags";
import { resolveServerUrl } from "@/config/server-url";
import type { EmailBrand } from "@/emails/brand";
import { emailBrand } from "@/emails/brand";
import { renderDigestEmail } from "@/emails/digest";
import type { AlertFrequency } from "@/lib/domain/job-vocab";
import { toJobListItem } from "@/lib/read/mappers";
import {
  JOB_LIST_POPULATE,
  JOB_LIST_SELECT,
  querySiteSettings,
} from "@/lib/read/queries";
import type { JobListItem } from "@/lib/read/types";
import type { AlertSubscriber } from "@/payload-types";

import { alertsReady } from "./config";
import { formatFromAddress } from "./from-address";
import { oneClickUnsubscribeUrl, unsubscribePageUrl } from "./links";
import { matchesAlertQuery } from "./match";
import { mapWithConcurrency } from "./pool";
import { parseAlertQueryFromUnknown } from "./query";
import type { AlertSender, OutgoingEmail } from "./sender";
import { hashToken, unsubscribeTokenFor } from "./tokens";

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const DIGEST_LIMIT = 20;
const PAGE_SIZE = 200;
const JOB_PAGE_SIZE = 200;
const SEND_CONCURRENCY = 8;

const PERIOD_DAYS: Record<AlertFrequency, number> = {
  daily: 1,
  weekly: 7,
};

export interface DigestSchedule {
  confirmedAt?: string | null;
  frequency: AlertFrequency;
  status: string;
  watermark?: string | null;
}

export interface DigestRunCounts {
  due: number;
  empty: number;
  failed: number;
  sent: number;
}

export type DigestRunResult = { skipped: "not_ready" } | DigestRunCounts;

export function periodKey(frequency: AlertFrequency, now: Date): string {
  if (frequency === "daily") {
    const year = now.getUTCFullYear();
    const month = String(now.getUTCMonth() + 1).padStart(2, "0");
    const day = String(now.getUTCDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  return isoWeekKey(now);
}

function isoWeekKey(now: Date): string {
  const date = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const weekday = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - weekday);
  const isoYear = date.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const days = (date.getTime() - yearStart.getTime()) / DAY_MS;
  const week = Math.ceil((days + 1) / 7);
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

export function idempotencyKey(
  subscriber: { id: number | string },
  frequency: AlertFrequency,
  now: Date
): string {
  return `alerts-${subscriber.id}-${frequency}-${periodKey(frequency, now)}`;
}

export function isDue(subscriber: DigestSchedule, now: Date): boolean {
  if (subscriber.status !== "active") {
    return false;
  }

  const anchorRaw = subscriber.watermark ?? subscriber.confirmedAt;
  if (!anchorRaw) {
    return false;
  }

  const anchor = new Date(anchorRaw).getTime();
  if (Number.isNaN(anchor)) {
    return false;
  }

  const periodMs = PERIOD_DAYS[subscriber.frequency] * DAY_MS;
  return anchor <= now.getTime() - periodMs + HOUR_MS;
}

function publishedMillis(value: string | null): number | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? null : parsed;
}

// An imported job can reach the board days after it was posted. Going by the
// posted date alone would drop it from every digest sent in between.
// Jobs are treated as immutable snapshots, so cache the parsed date instead
// of re-parsing (and re-comparing) it for every subscriber/heap comparison.
const listedCache = new WeakMap<JobListItem, number | null>();
function listedMillis(job: JobListItem): number | null {
  const cached = listedCache.get(job);
  if (cached !== undefined) {
    return cached;
  }
  const published = publishedMillis(job.publishedAt);
  const listed =
    published === null
      ? null
      : Math.max(published, publishedMillis(job.addedAt ?? null) ?? published);
  listedCache.set(job, listed);
  return listed;
}

function inDigestWindow(
  job: JobListItem,
  after: string | null,
  now: Date
): boolean {
  const listed = listedMillis(job);
  const start = publishedMillis(after);
  if (listed === null || start === null) {
    return false;
  }
  return listed > start && listed <= now.getTime();
}

// Newest on the board first, so the limit does not always cut late imports.
function byNewest(left: JobListItem, right: JobListItem): number {
  const listed = (listedMillis(right) ?? 0) - (listedMillis(left) ?? 0);
  if (listed !== 0) {
    return listed;
  }
  const published = (right.publishedAt ?? "").localeCompare(
    left.publishedAt ?? ""
  );
  if (published !== 0) {
    return published;
  }
  return right.id.localeCompare(left.id);
}

export function selectDigestJobs(
  jobs: readonly JobListItem[],
  subscriber: {
    confirmedAt?: string | null;
    query: unknown;
    watermark?: string | null;
  },
  now: Date
): JobListItem[] {
  const query = parseAlertQueryFromUnknown(subscriber.query);
  const after = subscriber.watermark ?? subscriber.confirmedAt ?? null;
  return jobs
    .filter(
      (job) =>
        job.indexable &&
        inDigestWindow(job, after, now) &&
        matchesAlertQuery(job, query)
    )
    .sort(byNewest)
    .slice(0, DIGEST_LIMIT);
}

interface DueSubscriber {
  confirmedAt: string | null;
  email: string;
  frequency: AlertFrequency;
  id: number;
  query: unknown;
  status: AlertSubscriber["status"];
  unsubscribeTokenHash: string | null;
  watermark: string | null;
}

function toDueSubscriber(doc: AlertSubscriber): DueSubscriber {
  return {
    confirmedAt: doc.confirmedAt ?? null,
    email: doc.email,
    frequency: doc.frequency,
    id: doc.id,
    query: doc.query,
    status: doc.status,
    unsubscribeTokenHash: doc.unsubscribeTokenHash ?? null,
    watermark: doc.watermark ?? null,
  };
}

function digestMessage(input: {
  brand: EmailBrand;
  from: string;
  jobs: JobListItem[];
  mailingAddress: string;
  secret: string;
  subscriber: DueSubscriber;
}): OutgoingEmail {
  const token = unsubscribeTokenFor(
    { email: input.subscriber.email, id: input.subscriber.id },
    input.secret
  );
  const unsubscribeUrl = unsubscribePageUrl(input.brand.siteUrl, token);
  const rendered = renderDigestEmail({
    brand: input.brand,
    frequency: input.subscriber.frequency,
    jobs: input.jobs,
    mailingAddress: input.mailingAddress,
    unsubscribeUrl,
  });
  const oneClick = oneClickUnsubscribeUrl(input.brand.siteUrl, token);

  return {
    from: input.from,
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
    html: rendered.html,
    subject: rendered.subject,
    text: rendered.text,
    to: input.subscriber.email,
  };
}

// The link is rebuilt from the id, the email and PAYLOAD_SECRET, but checked
// against a stored hash. Either input can change after signup, so store the
// current hash before mailing a link that would otherwise be dead.
async function keepUnsubscribeLinkValid(
  payload: Payload,
  subscriber: DueSubscriber,
  secret: string
): Promise<void> {
  const unsubscribeTokenHash = hashToken(
    unsubscribeTokenFor({ email: subscriber.email, id: subscriber.id }, secret)
  );
  if (unsubscribeTokenHash === subscriber.unsubscribeTokenHash) {
    return;
  }

  await payload.update({
    collection: "alert-subscribers",
    data: { unsubscribeTokenHash },
    depth: 0,
    id: subscriber.id,
    overrideAccess: true,
  });
}

async function markSent(
  payload: Payload,
  subscriber: DueSubscriber,
  now: Date
): Promise<void> {
  await payload.update({
    collection: "alert-subscribers",
    data: { watermark: now.toISOString() },
    depth: 0,
    id: subscriber.id,
    overrideAccess: true,
  });
}

// Paginated, bounded, shared scan: the database applies the widest (earliest
// due watermark) time cutoff on publication OR arrival (listed =
// max(publishedAt, createdAt), so listed > anchor iff either exceeds it, and
// listed <= now iff both do), then each page is matched in memory against
// every due subscriber in this batch. Subscribers sharing the same parsed
// query and watermark share one match result. Only the newest DIGEST_LIMIT
// matches per group are retained, so memory is bounded by batch size x limit,
// not by the number of jobs (10M) or subscribers. Per-subscriber windows are
// re-checked exactly (listed > own anchor), so no match is lost or leaked to
// a subscriber whose watermark is after the job.
interface DigestGroup {
  anchorMs: number;
  jobs: JobListItem[];
  query: ReturnType<typeof parseAlertQueryFromUnknown>;
  subscribers: DueSubscriber[];
}

function groupDueSubscribers(
  subscribers: DueSubscriber[],
  now: Date
): DigestGroup[] {
  const groups = new Map<string, DigestGroup>();
  for (const subscriber of subscribers) {
    if (!isDue(subscriber, now)) {
      continue;
    }
    const after = subscriber.watermark ?? subscriber.confirmedAt;
    const anchorMs = after ? new Date(after).getTime() : Number.NaN;
    const query = parseAlertQueryFromUnknown(subscriber.query);
    const key = `${anchorMs}|${JSON.stringify(query)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.subscribers.push(subscriber);
    } else {
      groups.set(key, { anchorMs, jobs: [], query, subscribers: [subscriber] });
    }
  }
  return [...groups.values()];
}

function offerTop(group: DigestGroup, job: JobListItem): void {
  const { jobs } = group;
  if (jobs.length >= DIGEST_LIMIT) {
    const worst = jobs.at(-1);
    if (worst && byNewest(job, worst) >= 0) {
      return;
    }
  }
  jobs.push(job);
  jobs.sort(byNewest);
  if (jobs.length > DIGEST_LIMIT) {
    jobs.length = DIGEST_LIMIT;
  }
}

function matchJobToGroups(
  job: JobListItem,
  groups: DigestGroup[],
  nowMs: number
): void {
  if (!job.indexable) {
    return;
  }
  const listed = listedMillis(job);
  if (listed === null || listed > nowMs) {
    return;
  }
  // Cheap window check per group before the exact query match.
  for (const group of groups) {
    if (listed > group.anchorMs && matchesAlertQuery(job, group.query)) {
      offerTop(group, job);
    }
  }
}

async function fetchSharedDigestJobs(
  payload: Payload,
  groups: DigestGroup[],
  now: Date
): Promise<void> {
  if (groups.length === 0) {
    return;
  }
  const earliest = Math.min(...groups.map((g) => g.anchorMs));
  if (!Number.isFinite(earliest)) {
    return;
  }
  const after = new Date(earliest).toISOString();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();
  let beforeId: number | undefined;
  while (true) {
    // biome-ignore lint/performance/noAwaitInLoops: Each batch depends on the preceding ID.
    const result = await payload.find({
      collection: "jobs",
      depth: 1,
      draft: false,
      limit: JOB_PAGE_SIZE,
      overrideAccess: false,
      pagination: false,
      select: JOB_LIST_SELECT,
      populate: JOB_LIST_POPULATE,
      sort: "-id",
      where: {
        and: [
          ...(beforeId === undefined ? [] : [{ id: { less_than: beforeId } }]),
          {
            or: [
              { publishedAt: { greater_than: after } },
              { createdAt: { greater_than: after } },
            ],
          },
          { publishedAt: { less_than_equal: nowIso } },
          { createdAt: { less_than_equal: nowIso } },
        ],
      },
    });
    if (result.docs.length === 0) {
      break;
    }
    for (const doc of result.docs) {
      matchJobToGroups(toJobListItem(doc), groups, nowMs);
    }
    if (result.docs.length < JOB_PAGE_SIZE) {
      break;
    }
    beforeId = result.docs.at(-1)?.id;
  }
}

type Delivery = "empty" | "failed" | "sent" | "skip";

async function deliverDigest(
  payload: Payload,
  subscriber: DueSubscriber,
  matched: JobListItem[],
  sender: AlertSender,
  context: {
    brand: EmailBrand;
    from: string;
    mailingAddress: string;
    secret: string;
  },
  now: Date
): Promise<Delivery> {
  // `matched` is non-empty here only for a due subscriber (grouped above);
  // keep the due check for safety if called elsewhere.
  if (!isDue(subscriber, now)) {
    return "skip";
  }
  if (matched.length === 0) {
    return "empty";
  }

  if (context.secret.length === 0) {
    payload.logger.error(
      { subscriberId: String(subscriber.id) },
      "Alert digest send failed"
    );
    return "failed";
  }

  try {
    await keepUnsubscribeLinkValid(payload, subscriber, context.secret);
    await sender.send(
      digestMessage({
        brand: context.brand,
        from: context.from,
        jobs: matched,
        mailingAddress: context.mailingAddress,
        secret: context.secret,
        subscriber,
      }),
      idempotencyKey(subscriber, subscriber.frequency, now)
    );
  } catch {
    payload.logger.error(
      { subscriberId: String(subscriber.id) },
      "Alert digest send failed"
    );
    return "failed";
  }

  try {
    await markSent(payload, subscriber, now);
  } catch {
    try {
      await markSent(payload, subscriber, now);
    } catch {
      // The email is already out. Without this write the next cron sends it again.
      payload.logger.fatal(
        { subscriberId: String(subscriber.id) },
        "Alert digest bookkeeping failed after the email was sent"
      );
    }
  }

  return "sent";
}

function countDelivery(counts: DigestRunCounts, delivery: Delivery): void {
  if (delivery === "skip") {
    return;
  }
  counts.due += 1;
  if (delivery === "empty") {
    counts.empty += 1;
  }
  if (delivery === "sent") {
    counts.sent += 1;
  }
  if (delivery === "failed") {
    counts.failed += 1;
  }
}

export async function runAlertDigests(
  payload: Payload,
  deps: { now: Date; sender: AlertSender }
): Promise<DigestRunResult> {
  const settings = await querySiteSettings(payload);
  if (!alertsReady(settings).ready) {
    return { skipped: "not_ready" };
  }

  const { fromEmail, fromName } = settings.alerts;
  const mailingAddress =
    typeof settings.alerts.mailingAddress === "string"
      ? settings.alerts.mailingAddress.trim()
      : "";
  if (fromEmail === null || mailingAddress.length === 0) {
    return { skipped: "not_ready" };
  }

  const secret = process.env.PAYLOAD_SECRET ?? "";
  const context = {
    brand: emailBrand(settings, resolveServerUrl(), isMarketingEnabled()),
    from: formatFromAddress(fromName, settings.name, fromEmail),
    mailingAddress,
    secret,
  };
  const counts: DigestRunCounts = { due: 0, empty: 0, failed: 0, sent: 0 };
  let lastId = 0;

  while (lastId >= 0) {
    // Cursor on id so a watermark update cannot move a row onto a page we already passed.
    // biome-ignore lint/performance/noAwaitInLoops: the next id cursor depends on this page
    const result = await payload.find({
      collection: "alert-subscribers",
      depth: 0,
      limit: PAGE_SIZE,
      pagination: false,
      overrideAccess: true,
      showHiddenFields: true,
      sort: "id",
      where: {
        and: [
          { status: { equals: "active" } },
          { id: { greater_than: lastId } },
        ],
      },
    });
    if (result.docs.length === 0) {
      break;
    }

    lastId = result.docs.reduce(
      (highest, doc) => Math.max(doc.id, highest),
      lastId
    );
    const subscribers = result.docs.map(toDueSubscriber);
    const groups = groupDueSubscribers(subscribers, deps.now);
    await fetchSharedDigestJobs(payload, groups, deps.now);
    const matchedById = new Map<number, JobListItem[]>();
    for (const group of groups) {
      for (const subscriber of group.subscribers) {
        matchedById.set(subscriber.id, group.jobs);
      }
    }
    await mapWithConcurrency(
      subscribers,
      SEND_CONCURRENCY,
      async (subscriber) => {
        const delivery = await deliverDigest(
          payload,
          subscriber,
          matchedById.get(subscriber.id) ?? [],
          deps.sender,
          context,
          deps.now
        );
        countDelivery(counts, delivery);
      }
    );
  }

  return counts;
}
