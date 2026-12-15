import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

const [host, mode, seconds, workers] = process.argv.slice(2);
const total = Number(process.env.BENCH_JOBS);
const browse = [
  "/browse",
  "/browse/skill/customer-service",
  "/browse/skill/customer-service/page/2",
  "/browse/skill/customer-service/page/3",
  "/browse/skill/python",
];
const board = [
  "/",
  "/jobs/search?q=engineer",
  "/jobs/search?sort=salary",
  "/jobs/search?q=python",
  "/jobs/search?q=zirconskill",
];
const routes = {
  board,
  specialty: board,
  browse,
  mixed: [...board, ...browse],
}[mode];
if (!routes || new URL(host).hostname !== "127.0.0.1") {
  throw new Error("Specify a local benchmark and a known phase");
}
function specialtyPage(key) {
  const expected = [];
  for (
    let id = key + 5000 * Math.floor((total - key) / 5000);
    id >= key && expected.length < 20;
    id -= 5000
  ) {
    if (id % 101 !== 0) {
      expected.push(id);
    }
  }
  return expected;
}

let errors = 0;
async function request(path) {
  const t = performance.now();
  const r = await fetch(host + path, {
    signal: AbortSignal.timeout(15_000),
    redirect: "error",
  });
  const body = await r.text();
  const ms = performance.now() - t;
  const ids = [
    ...new Set(
      Array.from(body.matchAll(/href="\/jobs\/job-(?<id>\d+)"/gu), (m) =>
        Number(m.groups.id)
      )
    ),
  ];
  const imported = new Set(
    Array.from(body.matchAll(/href="\/jobs\/bench-[^"]+"/gu), (m) => m[0])
  );
  if (!r.ok || body.includes("__next_error__")) {
    throw new Error(`${path} HTTP ${r.status}`);
  }
  let ok;
  if (path === "/browse") {
    ok = body.includes('href="/browse/skill/python"');
  } else if (path.includes("customer-service")) {
    ok = imported.size === (path.endsWith("/3") ? 10 : 20);
  } else if (path.includes("zirconskill")) {
    ok = ids.length === 1 && ids[0] === 1;
  } else if (path.includes("specialty")) {
    const key = Number(path.slice(-4));
    const expected = specialtyPage(key);
    ok =
      ids.length === expected.length &&
      ids.every((id, i) => id === expected[i]);
  } else if (path.includes("python") || path.includes("engineer")) {
    ok = ids.length === 20 && ids.every((id) => id % 4 === 0 || id % 4 === 3);
  } else {
    ok = ids.length + imported.size >= 20;
  }
  if (!ok) {
    throw new Error(`${path} unexpected result`);
  }
  return ms;
}
for (let i = 0; i < 60; i += 1) {
  try {
    // biome-ignore lint/performance/noAwaitInLoops: Wait for startup before measuring.
    const response = await fetch(host, {
      method: "HEAD",
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      break;
    }
  } catch {
    // The local server may still be starting.
  }
  await sleep(500);
}
for (const path of routes) {
  // biome-ignore lint/performance/noAwaitInLoops: Warm one route at a time.
  console.log(JSON.stringify({ path, firstMs: await request(path) }));
}
let index = 0;
const samples = [];
const start = performance.now();
const end = start + 1000 * Number(seconds);
async function worker() {
  while (performance.now() < end) {
    const i = index;
    index += 1;
    const key = 1000 + ((i * 2711) % 4000);
    const path =
      mode === "specialty"
        ? `/jobs/search?q=specialty${key % 101 === 0 ? key + 1 : key}`
        : routes[i % routes.length];
    try {
      // biome-ignore lint/performance/noAwaitInLoops: Exactly one outstanding request per reader.
      samples.push(await request(path));
    } catch (e) {
      errors += 1;
      if (errors <= 5) {
        console.error(e.message);
      }
    }
  }
}
await Promise.all(Array.from({ length: Number(workers) }, worker));
const duration = (performance.now() - start) / 1000;
samples.sort((a, b) => a - b);
const percentile = (p) => samples[Math.ceil(p * samples.length) - 1];
console.log(
  JSON.stringify({
    mode,
    total,
    workers: Number(workers),
    duration,
    requests: samples.length,
    errors,
    rps: samples.length / duration,
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
  })
);
if (errors || !samples.length) {
  process.exitCode = 1;
}
