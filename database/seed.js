import {
  MongoClient,
  ObjectId,
  Int32,
  Long,
} from "mongodb";

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { config } from "./config.js";

// ==========================================
// 1. CONFIGURATION
// ==========================================

const __dirname = path.dirname(
  fileURLToPath(import.meta.url)
);

const outputDir = path.join(
  __dirname,
  "generated"
);

const now = new Date("2026-01-01T00:00:00.000Z");

let objectIdCounter = 1;
let randomState = config.seed >>> 0;

const data = {
  tenants: [],
  branches: [],
  users: [],
  product_categories: [],
  products: [],
  product_variants: [],
  product_addons: [],
};

// ==========================================
// 2. DETERMINISTIC UTILITIES
// ==========================================

function random() {
  randomState = (
    Math.imul(1664525, randomState)
    + 1013904223
  ) >>> 0;

  return randomState / 4294967296;
}

function randomInt(min, max) {
  return Math.floor(
    random() * (max - min + 1)
  ) + min;
}

function randomItem(items) {
  return items[randomInt(0, items.length - 1)];
}

function createId() {
  return new ObjectId(
    (objectIdCounter++)
      .toString(16)
      .padStart(24, "0")
  );
}

function money(value) {
  return Long.fromNumber(value);
}

function timestamps() {
  return {
    createdAt: now,
    updatedAt: now,
  };
}

// ==========================================
// 3. GENERATE MASTER DATA
// ==========================================

function generateMasterData() {
  const tenantGroups = [];

  for (let t = 0; t < config.tenantCount; t++) {

    // TENANT

    const tenant = {
      _id: createId(),
      name: `Benchmark Tenant ${t + 1}`,
      businessType: "cafe",
      contact: {
        email: `tenant${t + 1}@example.com`,
        phone: "080000000000",
      },
      isActive: true,
      settings: {
        taxEnabled: true,
        taxPercentage: new Int32(10),
      },
      ...timestamps(),
    };

    data.tenants.push(tenant);

    const group = {
      tenant,
      branches: [],
      cashiers: [],
      categories: [],
      products: [],
      addons: [],
    };

    // BRANCHES

    for (
      let b = 0;
      b < config.branchesPerTenant;
      b++
    ) {
      const branch = {
        _id: createId(),
        tenantId: tenant._id,
        name: `Branch ${b + 1}`,
        address: "Benchmark Address",
        phone: "080000000000",
        isActive: true,
        ...timestamps(),
      };

      data.branches.push(branch);
      group.branches.push(branch);
    }

    // CASHIERS

    for (
      let c = 0;
      c < config.cashiersPerTenant;
      c++
    ) {
      const branch = group.branches[
        c % group.branches.length
      ];

      const cashier = {
        _id: createId(),
        tenantId: tenant._id,
        branchIds: [branch._id],
        name: `Cashier ${c + 1}`,
        email: `cashier-${t + 1}-${c + 1}@example.com`,
        role: "cashier",
        isActive: true,
        ...timestamps(),
      };

      data.users.push(cashier);
      group.cashiers.push(cashier);
    }

    // CATEGORIES

    for (
      let c = 0;
      c < config.categoriesPerTenant;
      c++
    ) {
      const category = {
        _id: createId(),
        tenantId: tenant._id,
        branchIds: null,
        name: `Category ${c + 1}`,
        description: "",
        isActive: true,
        status: "publish",
        ...timestamps(),
      };

      data.product_categories.push(category);
      group.categories.push(category);
    }

    // PRODUCTS & VARIANTS

    for (
      let p = 0;
      p < config.productsPerTenant;
      p++
    ) {
      const category = randomItem(
        group.categories
      );

      const product = {
        _id: createId(),
        tenantId: tenant._id,
        categoryId: category._id,
        branchIds: null,
        name: `Product ${p + 1}`,
        productMode: "fnb",
        sourceType: "internal",
        images: [],
        isActive: true,
        ...timestamps(),
      };

      data.products.push(product);

      const variants = [];

      for (
        let v = 0;
        v < config.variantsPerProduct;
        v++
      ) {
        const price = randomInt(10, 50) * 1000;
        const cost = Math.floor(price * 0.6);

        const variant = {
          _id: createId(),
          tenantId: tenant._id,
          productId: product._id,
          branchIds: null,
          name: `Variant ${v + 1}`,
          sku: `SKU-${t + 1}-${p + 1}-${v + 1}`,
          price: money(price),
          cost: money(cost),
          description: "",
          isActive: true,
          ...timestamps(),
        };

        data.product_variants.push(variant);
        variants.push(variant);
      }

      group.products.push({
        product,
        variants,
      });
    }

    // ADDONS

    for (
      let a = 0;
      a < config.addonsPerTenant;
      a++
    ) {
      const addon = {
        _id: createId(),
        tenantId: tenant._id,
        name: `Addon ${a + 1}`,
        availableFor: ["internal"],
        price: money(
          randomInt(2, 10) * 1000
        ),
        type: "single",
        maxSelection: new Int32(1),
        isActive: true,
        ...timestamps(),
      };

      data.product_addons.push(addon);
      group.addons.push(addon);
    }

    tenantGroups.push(group);
  }

  return tenantGroups;
}

// ==========================================
// 4. GENERATE TRANSACTION REQUESTS
// ==========================================

function generateTransactions(tenantGroups) {
  const transactions = [];

  for (
    let i = 0;
    i < config.transactionCount;
    i++
  ) {
    const group = randomItem(tenantGroups);

    const cashier = randomItem(group.cashiers);

    const branch = group.branches.find(
      (branch) =>
        branch._id.equals(cashier.branchIds[0])
    );

    const itemCount = randomInt(
      config.minItemsPerTransaction,
      config.maxItemsPerTransaction
    );

    const items = [];

    let subtotal = 0;

    for (let j = 0; j < itemCount; j++) {
      const selected = randomItem(
        group.products
      );

      const product = selected.product;

      const variant = randomItem(
        selected.variants
      );

      const qty = randomInt(1, 3);

      const price = variant.price.toNumber();

      const cost = variant.cost.toNumber();

      const addons = [];

      if (randomInt(0, 1) === 1) {
        const addon = randomItem(group.addons);

        addons.push({
          addonId: addon._id.toHexString(),
          name: addon.name,
          price: addon.price.toNumber(),
        });
      }

      const addonTotal = addons.reduce(
        (sum, addon) => sum + addon.price,
        0
      );

      subtotal += (price + addonTotal) * qty;

      items.push({
        productId: product._id.toHexString(),
        productName: product.name,

        variantId: variant._id.toHexString(),
        variantName: variant.name,

        sku: variant.sku,

        price,
        cost,
        qty,
        addons,
      });
    }

    const taxRate = 10;

    const discountAmount =
      Math.floor(subtotal * 0.05);

    const taxAmount = Math.floor(
      (subtotal - discountAmount)
      * taxRate / 100
    );

    const total =
      subtotal - discountAmount + taxAmount;

    const paymentMethod = randomItem([
      "cash",
      "qris",
      "debit",
    ]);

    const paidAmount =
      paymentMethod === "cash"
        ? Math.ceil(total / 10000) * 10000
        : total;

    transactions.push({
      tenantId: group.tenant._id.toHexString(),

      branchId: branch._id.toHexString(),

      invoiceNumber:
        `BENCH-${String(i + 1).padStart(12, "0")}`,

      statusPayment: "paid",

      statusOrder: "done",

      paymentMethod,

      tenant: {
        name: group.tenant.name,
        email: group.tenant.contact.email,
        phone: group.tenant.contact.phone,
        plan: "basic",
      },

      branch: {
        name: branch.name,
        phone: branch.phone,
      },

      cashier: {
        id: cashier._id.toHexString(),
        name: cashier.name,
        email: cashier.email,
      },

      customer: {
        name: "Guest",
      },

      items,

      discountAmount,

      taxRate,

      paidAmount,
    });
  }

  return transactions;
}

// ==========================================
// 5. INSERT MASTER DATA
// ==========================================

async function insertInBatches(
  collection,
  documents
) {
  for (
    let i = 0;
    i < documents.length;
    i += config.insertBatchSize
  ) {
    const batch = documents.slice(
      i,
      i + config.insertBatchSize
    );

    await collection.bulkWrite(
      batch.map((document) => ({
        replaceOne: {
          filter: { _id: document._id },
          replacement: document,
          upsert: true,
        },
      })),
      { ordered: true }
    );
  }
}

async function seedDatabase(client, databaseName) {
  const database = client.db(databaseName);

  console.log(`\nSeeding ${databaseName}`);

  for (
    const [collectionName, documents]
    of Object.entries(data)
  ) {
    await insertInBatches(
      database.collection(collectionName),
      documents
    );

    console.log(
      `${collectionName}: ${documents.length}`
    );
  }
}

// ==========================================
// 6. MAIN
// ==========================================

async function main() {
  console.log("Generating master data...");

  const tenantGroups = generateMasterData();

  console.log("Generating transactions...");

  const transactions = generateTransactions(
    tenantGroups
  );

  const client = new MongoClient(
    config.mongodbUri
  );

  try {
    await client.connect();

    for (const databaseName of config.databases) {
      await seedDatabase(client, databaseName);
    }

    fs.mkdirSync(outputDir, {
      recursive: true,
    });

    fs.writeFileSync(
      path.join(outputDir, "transactions.json"),
      JSON.stringify(transactions)
    );

    fs.writeFileSync(
      path.join(outputDir, "sample.json"),
      JSON.stringify(transactions[0], null, 2)
    );

    console.log("\n==========================");
    console.log("SEED COMPLETED");
    console.log("==========================");

    console.table(
      Object.entries(data).map(
        ([collection, documents]) => ({
          collection,
          count: documents.length,
        })
      )
    );

    console.log(
      `Transaction payloads: ${transactions.length}`
    );

    console.log(`Output: ${outputDir}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});