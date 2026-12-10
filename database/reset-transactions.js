const databaseNames = ["pos_benchmark_fastify", "pos_benchmark_rust"];

for (const name of databaseNames) {
  const database = db.getSiblingDB(name);

  print(`\nResetting database: ${name}`);

  if (database.getCollectionNames().includes("transactions")) {
    database.transactions.drop();
  }

  database.createCollection("transactions");

  const collection = database.transactions;

  // UNIQUE INVOICE INDEX

  collection.createIndex(
    {
      tenantId: 1,
      invoiceNumber: 1,
    },
    {
      name: "idx_transaction_unique_invoice",
      unique: true,
    },
  );

  // TRANSACTION DATE INDEX

  collection.createIndex(
    {
      tenantId: 1,
      branchId: 1,
      createdAt: -1,
    },
    {
      name: "idx_transaction_tenant_branch_date",
    },
  );

  // SALES CHANNEL INDEX

  collection.createIndex(
    {
      tenantId: 1,
      "salesChannel.id": 1,
      createdAt: 1,
    },
    {
      name: "idx_transaction_sales_channel",
    },
  );

  printjson(collection.getIndexes());

  const uniqueIndex = collection
    .getIndexes()
    .find((index) => index.name === "idx_transaction_unique_invoice");

  if (!uniqueIndex || uniqueIndex.unique !== true) {
    throw new Error(`Unique index creation failed: ${name}`);
  }

  print(`SUCCESS: ${name}`);
}

print("\nAll transaction collections are ready.");
