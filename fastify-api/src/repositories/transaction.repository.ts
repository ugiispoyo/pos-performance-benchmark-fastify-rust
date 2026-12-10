import type { ObjectId } from "mongodb";

import { getDatabase } from "../config/database.js";

import type { TransactionDocument } from "../schemas/transaction.js";

import { performanceMetrics } from "../metrics/performance.js";

export class TransactionRepository {
  private getCollection() {
    return getDatabase().collection<TransactionDocument>("transactions");
  }

  async create(transaction: TransactionDocument): Promise<ObjectId> {
    const startedAt = performance.now();

    try {
      const result = await this.getCollection().insertOne(transaction);

      if (!result.acknowledged) {
        throw new Error("Transaction insert was not acknowledged");
      }

      performanceMetrics.recordInsert();

      return result.insertedId;
    } finally {
      performanceMetrics.record(
        "databaseInsert",
        performance.now() - startedAt,
      );
    }
  }
}

export const transactionRepository = new TransactionRepository();
