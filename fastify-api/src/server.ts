import Fastify from "fastify";
import "dotenv/config";

import {
  connectDatabase,
  disconnectDatabase,
  getDatabase,
} from "./config/database.js";

const app = Fastify({
  logger: false,
});

const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3001);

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

app.addHook("onClose", async () => {
  await disconnectDatabase();
});

async function start() {
  try {
    await connectDatabase();

    await app.listen({
      host,
      port,
    });

    console.log(`Fastify API running at http://${host}:${port}`);
  } catch (error) {
    console.error(error);

    await disconnectDatabase();

    process.exit(1);
  }
}

async function shutdown() {
  await app.close();
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

start();
