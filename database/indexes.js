const databases = ["pos_benchmark_fastify", "pos_benchmark_rust"];

for (const databaseName of databases) {
  const database = db.getSiblingDB(databaseName);

  const collection = database.transactions;

  print(`\nChecking indexes: ${databaseName}`);

  // Check existing invoice index
  const existingIndex = collection
    .getIndexes()
    .find(
      (index) =>
        index.key.tenantId === 1 &&
        index.key.invoiceNumber === 1 &&
        Object.keys(index.key).length === 2,
    );

  // Remove incorrect non-unique index
  if (existingIndex && existingIndex.unique !== true) {
    collection.dropIndex(existingIndex.name);

    print("Removed incorrect invoice index");
  }

  // Create unique invoice index
  if (!existingIndex || existingIndex.unique !== true) {
    collection.createIndex(
      {
        tenantId: 1,
        invoiceNumber: 1,
      },
      {
        unique: true,
        name: "idx_transaction_unique_invoice",
      },
    );
  }

  // Create transaction date index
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

  // Create sales channel index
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
}

print("\nIndex setup completed");
