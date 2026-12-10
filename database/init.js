const databases = ["pos_benchmark_fastify", "pos_benchmark_rust"];

for (const databaseName of databases) {
  const database = db.getSiblingDB(databaseName);

  print(`Initializing database: ${databaseName}`);

  const collections = [
    "tenants",
    "branches",
    "users",
    "product_categories",
    "products",
    "product_variants",
    "product_addons",
    "transactions",
  ];

  for (const collection of collections) {
    if (!database.getCollectionNames().includes(collection)) {
      database.createCollection(collection);
      print(`Created collection: ${collection}`);
    }
  }

  // Transaction indexes
  database.transactions.createIndex(
    {
      tenantId: 1,
      branchId: 1,
      createdAt: -1,
    },
    {
      name: "idx_transaction_tenant_branch_date",
    },
  );

  database.transactions.createIndex(
    {
      tenantId: 1,
      invoiceNumber: 1,
    },
    {
      unique: true,
      name: "idx_transaction_unique_invoice",
    },
  );

  database.transactions.createIndex(
    {
      tenantId: 1,
      "salesChannel.id": 1,
      createdAt: 1,
    },
    {
      name: "idx_transaction_sales_channel",
    },
  );

  // Branch indexes
  database.branches.createIndex({ tenantId: 1 }, { name: "idx_branch_tenant" });

  // Product indexes
  database.products.createIndex(
    { tenantId: 1 },
    { name: "idx_product_tenant" },
  );

  database.products.createIndex(
    {
      tenantId: 1,
      categoryId: 1,
    },
    {
      name: "idx_product_category",
    },
  );

  // Category indexes
  database.product_categories.createIndex(
    {
      tenantId: 1,
      name: 1,
    },
    {
      unique: true,
      name: "idx_category_unique_name",
    },
  );

  print(`Database ${databaseName} initialized`);
}

print("All benchmark databases initialized.");
