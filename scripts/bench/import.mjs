import { performance } from "node:perf_hooks";
import config from "@payload-config";
import { getPayload } from "payload";
import { createBordfeedClient } from "@/lib/bordfeed/client";
import { dispatchConnectionEvent } from "@/lib/bordfeed/connection-store";
import { sealApiKey } from "@/lib/bordfeed/key";
import { runFeedSync } from "@/lib/bordfeed/sync";

const db = new URL(process.env.DATABASE_URL);
if (db.hostname !== "127.0.0.1" || db.pathname !== "/bordful_bench") {
  throw new Error("Isolated benchmark database required");
}
const payload = await getPayload({ config });
try {
  const apiKey = "benchmark-fixture";
  await dispatchConnectionEvent(payload, {
    ...sealApiKey(payload, apiKey),
    type: "key_stored",
  });
  await dispatchConnectionEvent(payload, {
    feedId: "11111111-1111-4111-8111-111111111111",
    type: "feed_ready",
  });
  const data = Array.from({ length: 50 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    slug: `bench-${i}`,
    title: `Support Specialist ${i}`,
    company: {
      id: `sample${i}`,
      name: `Sample ${i}`,
      slug: `sample-${i}`,
      domain: `sample${i}.example.org`,
    },
    description: "Support customers and improve infrastructure.",
    apply_url: `https://example.org/apply/${i}`,
    listing_url: `https://example.org/jobs/${i}`,
    posted_date: new Date().toISOString(),
    type: "Full-time",
    workplace_type: "Remote",
    skills: [
      i % 2 ? "Customer Service" : "customer service",
      i % 3 ? "Problem Solving" : "problem-solving",
      i % 4 ? "Communication" : "communication",
      "C++",
      "C#",
      "Testing",
      ...(i % 5 === 0 ? ["Customer service"] : []),
    ],
  }));
  let batches = 0;
  let singles = 0;
  const client = createBordfeedClient({
    apiKey,
    baseUrl: "https://example.org",
    clientHeaders: {},
    fetch: (url, init) => {
      if (new URL(url).pathname.startsWith("/api/v1/jobs/")) {
        singles += 1;
      }
      if (new URL(url).pathname === "/api/v1/job-statuses") {
        batches += 1;
        const { ids } = JSON.parse(init.body);
        return Promise.resolve(
          Response.json({
            jobs_charged: 0,
            data: ids.map((id) => ({ id, status: "active" })),
          })
        );
      }
      return Promise.resolve(
        Response.json({
          data,
          pagination: { has_more: false, next_cursor: null },
        })
      );
    },
  });
  const start = performance.now();
  const result = await runFeedSync(payload, { client });
  console.log(
    JSON.stringify({
      created: result.created,
      elapsedMs: performance.now() - start,
    })
  );
  if (result.created !== 50) {
    throw new Error("Expected 50 new jobs");
  }
  const replayStart = performance.now();
  const replay = await runFeedSync(payload, { client });
  console.log(
    JSON.stringify({
      batches,
      checked: replay.checkedJobs,
      created: replay.created,
      updated: replay.updated,
      replayMs: performance.now() - replayStart,
    })
  );
  if (
    singles !== 0 ||
    batches !== 1 ||
    replay.checkedJobs !== 50 ||
    replay.created !== 0 ||
    replay.unpublished !== 0 ||
    replay.fetchedJobs !== 50
  ) {
    throw new Error("Expected one status batch and no duplicate jobs");
  }
} finally {
  await payload.destroy();
}
