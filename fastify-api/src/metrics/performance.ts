type MetricName = "validation" | "calculation" | "databaseInsert" | "request";

interface DurationMetric {
  count: number;
  totalMs: number;
  minMs: number;
  maxMs: number;
}

function createDurationMetric(): DurationMetric {
  return {
    count: 0,
    totalMs: 0,
    minMs: Infinity,
    maxMs: 0,
  };
}

class PerformanceMetrics {
  private readonly startedAt = Date.now();

  private totalRequests = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private activeRequests = 0;
  private peakActiveRequests = 0;

  private insertedTransactions = 0;

  private readonly durations: Record<MetricName, DurationMetric> = {
    validation: createDurationMetric(),
    calculation: createDurationMetric(),
    databaseInsert: createDurationMetric(),
    request: createDurationMetric(),
  };

  startRequest(): void {
    this.totalRequests++;
    this.activeRequests++;

    this.peakActiveRequests = Math.max(
      this.peakActiveRequests,
      this.activeRequests,
    );
  }

  finishRequest(durationMs: number, success: boolean): void {
    this.activeRequests--;

    if (success) {
      this.successfulRequests++;
    } else {
      this.failedRequests++;
    }

    this.record("request", durationMs);
  }

  recordInsert(): void {
    this.insertedTransactions++;
  }

  record(name: MetricName, durationMs: number): void {
    const metric = this.durations[name];

    metric.count++;
    metric.totalMs += durationMs;

    metric.minMs = Math.min(metric.minMs, durationMs);

    metric.maxMs = Math.max(metric.maxMs, durationMs);
  }

  private round(value: number): number {
    return Number(value.toFixed(4));
  }

  private summarize(metric: DurationMetric) {
    return {
      count: metric.count,

      totalMs: this.round(metric.totalMs),

      averageMs: metric.count ? this.round(metric.totalMs / metric.count) : 0,

      minMs: metric.count ? this.round(metric.minMs) : 0,

      maxMs: this.round(metric.maxMs),
    };
  }

  snapshot() {
    const uptimeSeconds = (Date.now() - this.startedAt) / 1000;

    const memory = process.memoryUsage();

    const cpu = process.cpuUsage();

    const mb = (bytes: number) => this.round(bytes / 1024 / 1024);

    const completedRequests = this.successfulRequests + this.failedRequests;

    return {
      runtime: "nodejs",
      framework: "fastify",

      uptimeSeconds: this.round(uptimeSeconds),

      requests: {
        total: this.totalRequests,
        completed: completedRequests,
        success: this.successfulRequests,
        failed: this.failedRequests,
        active: this.activeRequests,
        peakActive: this.peakActiveRequests,

        errorRate: completedRequests
          ? this.round((this.failedRequests / completedRequests) * 100)
          : 0,
      },

      transactions: {
        inserted: this.insertedTransactions,

        averagePerSecond:
          uptimeSeconds > 0
            ? this.round(this.insertedTransactions / uptimeSeconds)
            : 0,
      },

      latency: {
        validation: this.summarize(this.durations.validation),

        calculation: this.summarize(this.durations.calculation),

        databaseInsert: this.summarize(this.durations.databaseInsert),

        request: this.summarize(this.durations.request),
      },

      memory: {
        rssMB: mb(memory.rss),
        heapTotalMB: mb(memory.heapTotal),
        heapUsedMB: mb(memory.heapUsed),
        externalMB: mb(memory.external),
      },

      cpu: {
        userSeconds: this.round(cpu.user / 1_000_000),

        systemSeconds: this.round(cpu.system / 1_000_000),
      },
    };
  }
}

export const performanceMetrics = new PerformanceMetrics();
