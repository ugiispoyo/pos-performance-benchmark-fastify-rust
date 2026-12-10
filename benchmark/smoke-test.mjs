import fs from "node:fs";

import { performance } from "node:perf_hooks";

import { randomUUID } from "node:crypto";

// ==========================================
// 1. CONFIGURATION
// ==========================================

const BASE_URL = (
  process.env.API_BASE_URL ||
  "mongodb://user:secret@127.0.0.1:27017/?authSource=admin"
).replace(/\/+$/, "");

const targetUrl = new URL(BASE_URL);

if (
  !["http:", "https:"].includes(targetUrl.protocol) ||
  targetUrl.username ||
  targetUrl.password
) {
  throw new Error("Invalid API_BASE_URL. Use an HTTP or HTTPS API URL.");
}

console.log(`API Target: ${BASE_URL}`);

const TOTAL_REQUESTS = Number(process.env.TOTAL_REQUESTS || 100);

const CONCURRENCY = Number(process.env.CONCURRENCY || 100);

const TIMEOUT_MS = 30000;

if (
  !Number.isSafeInteger(TOTAL_REQUESTS) ||
  TOTAL_REQUESTS < 1 ||
  !Number.isSafeInteger(CONCURRENCY) ||
  CONCURRENCY < 1
) {
  throw new Error("Invalid benchmark configuration");
}

const RUN_ID = randomUUID();

// ==========================================
// 2. LOAD PAYLOADS
// ==========================================

const transactions = JSON.parse(
  fs.readFileSync(
    new URL("../database/generated/transactions.json", import.meta.url),
    "utf8",
  ),
);

if (!transactions.length) {
  throw new Error("Transaction dataset is empty");
}

const payloads = Array.from({ length: TOTAL_REQUESTS }, (_, index) => ({
  ...transactions[index % transactions.length],

  invoiceNumber: `BENCH-${RUN_ID}-${index}`,
}));

// Serialize before measurement

const bodies = payloads.map((payload) => JSON.stringify(payload));

// ==========================================
// 3. METRICS
// ==========================================

const results = [];

let currentIndex = 0;

let success = 0;

let failed = 0;

let activeRequests = 0;

let peakActiveRequests = 0;

// ==========================================
// 4. CREATE TRANSACTION
// ==========================================

async function createTransaction(index) {
  const startedAt = performance.now();

  activeRequests++;

  peakActiveRequests = Math.max(peakActiveRequests, activeRequests);

  try {
    const response = await fetch(`${BASE_URL}/api/transactions`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: bodies[index],

      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const responseBody = await response.text();

    const durationMs = performance.now() - startedAt;

    if (response.status === 201) {
      success++;
    } else {
      failed++;
    }

    return {
      index,
      status: response.status,

      success: response.status === 201,

      durationMs,

      error: response.status === 201 ? null : responseBody,
    };
  } catch (error) {
    failed++;

    return {
      index,

      status: 0,

      success: false,

      durationMs: performance.now() - startedAt,

      error: error.message,
    };
  } finally {
    activeRequests--;
  }
}

// ==========================================
// 5. WORKER
// ==========================================

async function worker() {
  while (true) {
    const index = currentIndex++;

    if (index >= TOTAL_REQUESTS) {
      break;
    }

    const result = await createTransaction(index);

    results.push(result);
  }
}

// ==========================================
// 6. PERCENTILE
// ==========================================

function percentile(values, percent) {
  if (!values.length) {
    return 0;
  }

  const sorted = [...values].sort((a, b) => a - b);

  const index = Math.ceil((percent / 100) * sorted.length) - 1;

  return sorted[Math.max(0, index)];
}

// ==========================================
// 7. RUN BENCHMARK
// ==========================================

async function main() {
  console.log("\n============================");

  console.log("TRANSACTION SMOKE BENCHMARK");

  console.log("============================");

  console.log(`Target: ${BASE_URL}`);

  console.log(`Requests: ${TOTAL_REQUESTS}`);

  console.log(`Concurrency: ${CONCURRENCY}`);

  console.log(`Run ID: ${RUN_ID}`);

  console.log("\nRunning benchmark...\n");

  const startedAt = performance.now();

  const workerCount = Math.min(CONCURRENCY, TOTAL_REQUESTS);

  await Promise.all(Array.from({ length: workerCount }, () => worker()));

  const durationMs = performance.now() - startedAt;

  const durationSeconds = durationMs / 1000;

  // ========================================
  // 8. CALCULATE METRICS
  // ========================================

  const latencies = results.map((result) => result.durationMs);

  const totalLatency = latencies.reduce((sum, value) => sum + value, 0);

  const averageLatency = totalLatency / latencies.length;

  const summary = {
    target: BASE_URL,

    runId: RUN_ID,

    requests: TOTAL_REQUESTS,

    concurrency: CONCURRENCY,

    completed: results.length,

    success,

    failed,

    errorRate: Number(((failed / TOTAL_REQUESTS) * 100).toFixed(2)),

    durationMs: Number(durationMs.toFixed(2)),

    requestsPerSecond: Number((results.length / durationSeconds).toFixed(2)),

    transactionsPerSecond: Number((success / durationSeconds).toFixed(2)),

    peakActiveRequests,

    averageLatencyMs: Number(averageLatency.toFixed(2)),

    minLatencyMs: Number(
      latencies
        .reduce((min, value) => Math.min(min, value), Infinity)
        .toFixed(2),
    ),

    p50LatencyMs: Number(percentile(latencies, 50).toFixed(2)),

    p95LatencyMs: Number(percentile(latencies, 95).toFixed(2)),

    p99LatencyMs: Number(percentile(latencies, 99).toFixed(2)),

    maxLatencyMs: Number(
      latencies.reduce((max, value) => Math.max(max, value), 0).toFixed(2),
    ),
  };

  console.table(summary);

  // ========================================
  // 9. DISPLAY ERRORS
  // ========================================

  if (failed > 0) {
    console.log("\nFAILED REQUESTS:");

    console.table(results.filter((result) => !result.success).slice(0, 10));

    process.exitCode = 1;
  }

  // ========================================
  // 10. SAVE RESULTS
  // ========================================

  const outputDirectory = new URL("../results/", import.meta.url);

  fs.mkdirSync(outputDirectory, {
    recursive: true,
  });

  const fileName = `smoke-${RUN_ID}.json`;

  fs.writeFileSync(
    new URL(fileName, outputDirectory),

    JSON.stringify(summary, null, 2),
  );

  console.log(`\nResult saved: results/${fileName}`);
}

main().catch((error) => {
  console.error(error);

  process.exitCode = 1;
});
