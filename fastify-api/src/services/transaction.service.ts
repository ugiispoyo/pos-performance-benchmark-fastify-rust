import { ObjectId, Int32, Long } from "mongodb";

import { randomUUID } from "node:crypto";

import type {
  CreateTransactionInput,
  TransactionDocument,
  TransactionItemDocument,
} from "../schemas/transaction.js";

import { transactionRepository } from "../repositories/transaction.repository.js";

import { performanceMetrics } from "../metrics/performance.js";

// ==========================================
// BUSINESS ERROR
// ==========================================

export class TransactionError extends Error {
  constructor(
    message: string,
    public readonly statusCode = 400,
  ) {
    super(message);
    this.name = "TransactionError";
  }
}

// ==========================================
// TRANSACTION SERVICE
// ==========================================

export class TransactionService {
  private money(value: number): Long {
    return Long.fromNumber(value);
  }

  private buildTransaction(input: CreateTransactionInput): TransactionDocument {
    // ======================================
    // 1. CALCULATE ITEMS
    // ======================================

    let subtotal = 0;
    let totalQty = 0;

    const items: TransactionItemDocument[] = input.items.map((item) => {
      const addonTotal = item.addons.reduce(
        (sum, addon) => sum + addon.price,
        0,
      );

      const itemSubtotal = (item.price + addonTotal) * item.qty;

      subtotal += itemSubtotal;

      totalQty += item.qty;

      return {
        productId: new ObjectId(item.productId),

        productName: item.productName,

        variantId: new ObjectId(item.variantId),

        variantName: item.variantName,

        sku: item.sku,

        price: this.money(item.price),

        cost: this.money(item.cost),

        qty: new Int32(item.qty),

        addons: item.addons.map((addon) => ({
          addonId: new ObjectId(addon.addonId),

          name: addon.name,

          price: this.money(addon.price),
        })),

        subtotal: this.money(itemSubtotal),
      };
    });

    // ======================================
    // 2. VALIDATE DISCOUNT
    // ======================================

    if (input.discountAmount > subtotal) {
      throw new TransactionError("Discount cannot exceed subtotal");
    }

    const discountAmount = input.discountAmount;

    // ======================================
    // 3. CALCULATE TAX
    // ======================================

    const taxableAmount = subtotal - discountAmount;

    const taxAmount = Math.floor((taxableAmount * input.taxRate) / 100);

    // ======================================
    // 4. CALCULATE GRAND TOTAL
    // ======================================

    const total = taxableAmount + taxAmount;

    // ======================================
    // 5. VALIDATE PAYMENT
    // ======================================

    if (input.paidAmount < total) {
      throw new TransactionError("Insufficient payment amount");
    }

    if (input.paymentMethod !== "cash" && input.paidAmount !== total) {
      throw new TransactionError("Non-cash payment must equal total");
    }

    const changeAmount = input.paidAmount - total;

    // ======================================
    // 6. BUILD TRANSACTION DOCUMENT
    // ======================================

    const now = new Date();

    const transaction: TransactionDocument = {
      _id: new ObjectId(),

      tenantId: new ObjectId(input.tenantId),

      branchId: new ObjectId(input.branchId),

      invoiceNumber: input.invoiceNumber,

      originalInvoiceNumber: input.invoiceNumber,

      splitGroupId: randomUUID(),

      splitSequence: new Int32(1),

      splitGroupCount: new Int32(1),

      statusPayment: input.statusPayment,

      statusOrder: input.statusOrder,

      paymentMethod: input.paymentMethod,

      tenant: input.tenant,

      branch: input.branch,

      cashier: {
        id: new ObjectId(input.cashier.id),

        name: input.cashier.name,

        email: input.cashier.email,
      },

      customer: input.customer,

      items,

      totalQty: new Int32(totalQty),

      summary: {
        subtotal: this.money(subtotal),

        discountAmount: this.money(discountAmount),

        appliedDiscounts: [],

        tax: {
          isEnabled: input.taxRate > 0,

          rate: new Int32(input.taxRate),

          amount: this.money(taxAmount),
        },

        total: this.money(total),
      },

      payment: {
        paidAmount: this.money(input.paidAmount),

        changeAmount: this.money(changeAmount),
      },

      statusHistory: [
        {
          statusPayment: "paid",
          timestamp: now,
        },
      ],

      createdAt: now,

      updatedAt: now,
    };

    return transaction;
  }

  // ========================================
  // CREATE TRANSACTION
  // ========================================

  async create(input: CreateTransactionInput) {
    const startedAt = performance.now();

    const transaction = (() => {
      try {
        return this.buildTransaction(input);
      } finally {
        performanceMetrics.record("calculation", performance.now() - startedAt);
      }
    })();

    const insertedId = await transactionRepository.create(transaction);

    return {
      id: insertedId.toHexString(),

      invoiceNumber: transaction.invoiceNumber,

      totalQty: transaction.totalQty.valueOf(),

      subtotal: transaction.summary.subtotal.toNumber(),

      discountAmount: transaction.summary.discountAmount.toNumber(),

      taxAmount: transaction.summary.tax.amount.toNumber(),

      total: transaction.summary.total.toNumber(),

      paidAmount: transaction.payment.paidAmount.toNumber(),

      changeAmount: transaction.payment.changeAmount.toNumber(),

      createdAt: transaction.createdAt.toISOString(),
    };
  }
}

export const transactionService = new TransactionService();
