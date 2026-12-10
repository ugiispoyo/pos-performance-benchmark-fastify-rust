import {
  MongoClient,
  Db,
  Collection
} from "mongodb";

let client: MongoClient | undefined;
let database: Db | undefined;

export async function connectDatabase(): Promise<Db> {
  const uri = process.env.MONGODB_URI
    || "mongodb://user:secret@127.0.0.1:27017/?authSource=admin";

  const databaseName = process.env.MONGODB_DATABASE
    || "pos_benchmark_fastify";

  const maxPoolSize = Number(
    process.env.MONGODB_MAX_POOL_SIZE || 100
  );

  if (databaseName !== "pos_benchmark_fastify") {
    throw new Error("Invalid benchmark database name");
  }

  client = new MongoClient(uri, {
    maxPoolSize,
    minPoolSize: 0,
    maxConnecting: 2,

    connectTimeoutMS: 10000,
    serverSelectionTimeoutMS: 10000,

    retryWrites: false,
    retryReads: false,

    readPreference: "primary",

    writeConcern: {
      w: 1,
      journal: true
    }
  });

  await client.connect();

  database = client.db(databaseName);

  await database.command({
    ping: 1
  });

  console.log("MongoDB connected");
  console.log(`Database: ${databaseName}`);
  console.log(`Max pool size: ${maxPoolSize}`);

  return database;
}

export function getDatabase(): Db {
  if (!database) {
    throw new Error("Database not initialized");
  }

  return database;
}

export function getTransactionCollection(): Collection {
  return getDatabase().collection("transactions");
}

export async function disconnectDatabase(): Promise<void> {
  if (client) {
    await client.close();

    client = undefined;
    database = undefined;

    console.log("MongoDB disconnected");
  }
}