const objectId = {
  type: "string",
  pattern: "^[a-fA-F0-9]{24}$",
};

const text = {
  type: "string",
  minLength: 1,
  maxLength: 255,
};

const money = {
  type: "integer",
  minimum: 0,
  maximum: 10_000_000,
};

const amount = {
  type: "integer",
  minimum: 0,
  maximum: 10_000_000_000_000,
};

export const createTransactionSchema = {
  type: "object",
  additionalProperties: false,

  required: [
    "tenantId",
    "branchId",
    "invoiceNumber",
    "statusPayment",
    "statusOrder",
    "paymentMethod",
    "tenant",
    "branch",
    "cashier",
    "customer",
    "items",
    "discountAmount",
    "taxRate",
    "paidAmount",
  ],

  properties: {
    tenantId: objectId,
    branchId: objectId,
    invoiceNumber: text,

    statusPayment: {
      type: "string",
      enum: ["paid"],
    },

    statusOrder: {
      type: "string",
      enum: ["done"],
    },

    paymentMethod: {
      type: "string",
      enum: ["cash", "qris", "debit"],
    },

    tenant: {
      type: "object",
      additionalProperties: false,
      required: ["name", "email", "phone", "plan"],
      properties: {
        name: text,
        email: text,
        phone: text,
        plan: text,
      },
    },

    branch: {
      type: "object",
      additionalProperties: false,
      required: ["name", "phone"],
      properties: {
        name: text,
        phone: text,
      },
    },

    cashier: {
      type: "object",
      additionalProperties: false,
      required: ["id", "name", "email"],
      properties: {
        id: objectId,
        name: text,
        email: text,
      },
    },

    customer: {
      type: "object",
      additionalProperties: false,
      required: ["name"],
      properties: {
        name: text,
      },
    },

    items: {
      type: "array",
      minItems: 1,
      maxItems: 100,

      items: {
        type: "object",
        additionalProperties: false,

        required: [
          "productId",
          "productName",
          "variantId",
          "variantName",
          "sku",
          "price",
          "cost",
          "qty",
          "addons",
        ],

        properties: {
          productId: objectId,
          productName: text,

          variantId: objectId,
          variantName: text,

          sku: text,

          price: money,
          cost: money,

          qty: {
            type: "integer",
            minimum: 1,
            maximum: 100,
          },

          addons: {
            type: "array",
            maxItems: 20,

            items: {
              type: "object",
              additionalProperties: false,

              required: ["addonId", "name", "price"],

              properties: {
                addonId: objectId,
                name: text,
                price: money,
              },
            },
          },
        },
      },
    },

    discountAmount: amount,

    taxRate: {
      type: "integer",
      minimum: 0,
      maximum: 100,
    },

    paidAmount: amount,
  },
};
