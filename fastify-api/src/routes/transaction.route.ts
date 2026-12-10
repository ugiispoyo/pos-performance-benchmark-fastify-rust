import type { FastifyInstance, FastifyRequest } from "fastify";

import { MongoServerError } from "mongodb";

import type { CreateTransactionInput } from "../schemas/transaction.js";

import { createTransactionSchema } from "../schemas/transaction.validation.js";

import {
  transactionService,
  TransactionError,
} from "../services/transaction.service.js";

import { performanceMetrics } from "../metrics/performance.js";

interface RequestTiming {
  startedAt: number;
  validationStartedAt?: number;
}

export async function transactionRoutes(app: FastifyInstance) {
  const timings = new WeakMap<FastifyRequest, RequestTiming>();

  app.post<{
    Body: CreateTransactionInput;
  }>(
    "/transactions",

    {
      schema: {
        body: createTransactionSchema,
      },

      // ====================================
      // START REQUEST METRICS
      // ====================================

      onRequest: async (request) => {
        timings.set(request, {
          startedAt: performance.now(),
        });

        performanceMetrics.startRequest();
      },

      // ====================================
      // BEFORE VALIDATION
      // ====================================

      preValidation: async (request) => {
        const timing = timings.get(request);

        if (timing) {
          timing.validationStartedAt = performance.now();
        }
      },

      // ====================================
      // AFTER SUCCESSFUL VALIDATION
      // ====================================

      preHandler: async (request) => {
        const timing = timings.get(request);

        if (timing?.validationStartedAt !== undefined) {
          performanceMetrics.record(
            "validation",
            performance.now() - timing.validationStartedAt,
          );
        }
      },

      // ====================================
      // REQUEST COMPLETED
      // ====================================

      onResponse: async (request, reply) => {
        const timing = timings.get(request);

        if (!timing) {
          return;
        }

        performanceMetrics.finishRequest(
          performance.now() - timing.startedAt,

          reply.statusCode === 201,
        );

        timings.delete(request);
      },
    },

    // ======================================
    // HANDLER
    // ======================================

    async (request, reply) => {
      try {
        const result = await transactionService.create(request.body);

        return reply.code(201).send({
          success: true,
          message: "Transaction created",
          data: result,
        });
      } catch (error) {
        if (error instanceof TransactionError) {
          return reply.code(error.statusCode).send({
            success: false,
            message: error.message,
          });
        }

        if (error instanceof MongoServerError && error.code === 11000) {
          return reply.code(409).send({
            success: false,
            message: "Invoice already exists",
          });
        }

        return reply.code(500).send({
          success: false,
          message: "Failed to create transaction",
        });
      }
    },
  );
}
