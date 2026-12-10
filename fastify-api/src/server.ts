import Fastify from "fastify";

import "dotenv/config";

import {
  connectDatabase,
  disconnectDatabase,
  getDatabase,
} from "./config/database.js";

import { transactionRoutes } from "./routes/transaction.route.js";

import { performanceMetrics } from "./metrics/performance.js";

// ==========================================
// 1. APP CONFIGURATION
// ==========================================

const app = Fastify({
  logger: false,

  bodyLimit: 1024 * 1024,

  ajv: {
    customOptions: {
      coerceTypes: false,
      removeAdditional: false,
      useDefaults: false,
    },
  },
});

const host = process.env.HOST || "127.0.0.1";

const port = Number(process.env.PORT || 3001);

// ==========================================
// 2. ERROR HANDLER
// ==========================================

app.setErrorHandler((error, request, reply) => {
  if (error.validation) {
    return reply.code(400).send({
      success: false,
      message: "Invalid request payload",
    });
  }

  const statusCode = error.statusCode;

  if (statusCode && statusCode >= 400 && statusCode < 500) {
    return reply.code(statusCode).send({
      success: false,
      message: error.message,
    });
  }

  return reply.code(500).send({
    success: false,
    message: "Internal server error",
  });
});

// ==========================================
// 3. HEALTH CHECK
// ==========================================

app.get("/health", async (request, reply) => {
  try {
    const database = getDatabase();

    await database.command({
      ping: 1,
    });

    return {
      success: true,
      message: "OK",

      database: {
        connected: true,
        name: database.databaseName,
      },
    };
  } catch {
    return reply.code(503).send({
      success: false,
      message: "Database unavailable",

      database: {
        connected: false,
      },
    });
  }
});

// ==========================================
// 4. METRICS
// ==========================================

app.get("/metrics", async () => {
  return performanceMetrics.snapshot();
});

// ==========================================
// 5. REGISTER ROUTES
// ==========================================

app.register(transactionRoutes, {
  prefix: "/api",
});

// ==========================================
// 6. DATABASE SHUTDOWN
// ==========================================

app.addHook("onClose", async () => {
  await disconnectDatabase();
});

// ==========================================
// 7. START SERVER
// ==========================================

async function start() {
  try {
    await connectDatabase();

    await app.listen({
      host,
      port,
    });

    console.log(`Fastify API running at http://${host}:${port}`);

    console.log("POST /api/transactions");

    console.log("GET  /metrics");

    console.log("GET  /health");
  } catch (error) {
    console.error(error);

    await disconnectDatabase();

    process.exit(1);
  }
}

// ==========================================
// 8. GRACEFUL SHUTDOWN
// ==========================================

async function shutdown() {
  await app.close();
}

process.once("SIGINT", shutdown);

process.once("SIGTERM", shutdown);

start();
