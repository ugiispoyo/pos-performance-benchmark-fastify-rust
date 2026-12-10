export const config = {
  mongodbUri: "mongodb://user:secret@127.0.0.1:27017/?authSource=admin",

  databases: [
    "pos_benchmark_fastify",
    "pos_benchmark_rust",
  ],

  seed: 12345,

  tenantCount: 100,
  branchesPerTenant: 3,
  cashiersPerTenant: 10,
  categoriesPerTenant: 10,
  productsPerTenant: 300,
  variantsPerProduct: 3,
  addonsPerTenant: 50,

  transactionCount: 10000,

  minItemsPerTransaction: 1,
  maxItemsPerTransaction: 5,

  insertBatchSize: 1000,
};