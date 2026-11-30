import os from "node:os";
import { Worker } from "bullmq";
import { env } from "../../config/env.config.js";
import { ActorExecution } from "../../models/actor-execution.model.js";
import { SearchSession } from "../../models/search-session.model.js";
import { createRedisConnection } from "./redis.connection.js";
import { processSearchJob } from "./job-search.processor.js";
import { reconcileQueuedSession } from "./job-finder.queue.js";

const HEARTBEAT_PREFIX = "jobfinder:worker:heartbeat:";
const HEARTBEAT_INTERVAL_MS = 15_000;
let worker;
let processorRedis;
let heartbeatTimer;
let workerId;
const activeJobIds = new Set();

async function writeHeartbeat() {
  await processorRedis.set(
    `${HEARTBEAT_PREFIX}${workerId}`,
    JSON.stringify({
      workerId,
      pid: process.pid,
      hostname: os.hostname(),
      concurrency: env.jobFinderWorkerConcurrency,
      activeJobs: activeJobIds.size,
      lastSeenAt: new Date().toISOString(),
    }),
    "EX",
    45
  );
}

async function handleFailedJob(job, error) {
  if (!job) return;
  const sessionId = job.data?.sessionId;
  if (!sessionId) return;

  const session = await SearchSession.findById(sessionId).lean();
  if (!session) return;

  const isCancelled = Boolean(session.cancelRequestedAt);
  const attempts = Number(job.opts.attempts) || 1;
  const willRetry =
    !isCancelled &&
    job.attemptsMade < attempts &&
    !error.name?.includes("Unrecoverable");
  if (willRetry) {
    await SearchSession.updateOne(
      {
        _id: sessionId,
        status: { $nin: ["CANCELLED", "COMPLETED", "PARTIAL"] },
      },
      {
        $set: {
          status: "RETRYING",
          retryCount: job.attemptsMade,
          lastError: error.message,
        },
      }
    );
    await ActorExecution.updateMany(
      { searchSessionId: sessionId, status: { $in: ["FAILED", "TIMED-OUT"] } },
      { $set: { status: "RETRYING" } }
    );
    return;
  }

  const status = isCancelled
    ? "CANCELLED"
    : session.totals?.jobsCollected > 0
      ? "PARTIAL"
      : "FAILED";
  await SearchSession.updateOne(
    { _id: sessionId },
    {
      $set: {
        status,
        completedAt: new Date(),
        lastError: error.message,
        retryCount: Math.max(0, job.attemptsMade - 1),
      },
      $unset: { activeProfileId: "", workerHeartbeatAt: "" },
    }
  );
  await ActorExecution.updateMany(
    {
      searchSessionId: sessionId,
      status: { $in: ["STARTING", "RUNNING", "RETRYING"] },
    },
    {
      $set: {
        status: isCancelled ? "CANCELLED" : "FAILED",
        completedAt: new Date(),
        ...(isCancelled
          ? {
              "attempts.$[attemptEntry].status": "CANCELLED",
              "attempts.$[attemptEntry].completedAt": new Date(),
            }
          : {}),
      },
      $push: { errorDetails: `${new Date().toISOString()} ${error.message}` },
    },
    isCancelled
      ? {
          arrayFilters: [
            {
              "attemptEntry.status": {
                $in: ["STARTING", "RUNNING", "RETRYING"],
              },
            },
          ],
        }
      : {}
  );
}

async function reconcileQueuedSessions() {
  const sessions = await SearchSession.find({
    status: "QUEUED",
  }).sort({ createdAt: 1 });
  for (const session of sessions) {
    await reconcileQueuedSession(session);
  }
}

export async function startJobFinderWorker() {
  if (worker) return worker;

  workerId = `${os.hostname()}-${process.pid}`;
  processorRedis = createRedisConnection();
  await processorRedis.ping();
  await reconcileQueuedSessions();

  worker = new Worker(
    env.jobFinderQueueName,
    (job) => processSearchJob(job, processorRedis),
    {
      connection: createRedisConnection(),
      concurrency: env.jobFinderWorkerConcurrency,
      lockDuration: 120_000,
      stalledInterval: 30_000,
      maxStalledCount: 2,
    }
  );
  worker.on("failed", (job, error) => {
    if (job?.id) activeJobIds.delete(job.id);
    handleFailedJob(job, error).catch((handlerError) => {
      console.error(
        "Could not persist failed job state:",
        handlerError.message
      );
    });
  });
  worker.on("stalled", (jobId) => {
    console.warn(`Job Finder queue job stalled: ${jobId}`);
  });
  worker.on("error", (error) => {
    console.error("Job Finder worker error:", error.message);
  });
  worker.on("completed", (job) => {
    activeJobIds.delete(job.id);
    console.info(`Job Finder queue job completed: ${job.id}`);
  });
  worker.on("active", (job) => {
    activeJobIds.add(job.id);
  });
  await worker.waitUntilReady();
  await writeHeartbeat();
  heartbeatTimer = setInterval(() => {
    writeHeartbeat().catch((error) => {
      console.error(
        "Could not update Job Finder worker heartbeat:",
        error.message
      );
    });
  }, HEARTBEAT_INTERVAL_MS);
  heartbeatTimer.unref();
  return worker;
}

export async function stopJobFinderWorker() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  }
  const activeWorker = worker;
  worker = null;
  if (activeWorker) {
    let shutdownTimer;
    await Promise.race([
      activeWorker.close(),
      new Promise((resolve) => {
        shutdownTimer = setTimeout(async () => {
          console.error("Forcing Job Finder worker shutdown after timeout");
          await activeWorker.close(true);
          resolve();
        }, env.workerShutdownTimeoutMs);
      }),
    ]);
    clearTimeout(shutdownTimer);
  }
  if (processorRedis) {
    if (workerId) {
      await processorRedis.del(`${HEARTBEAT_PREFIX}${workerId}`);
    }
    await processorRedis.quit();
    processorRedis = null;
  }
  activeJobIds.clear();
}

export function getWorkerInfo() {
  return {
    running: Boolean(worker),
    workerId: workerId || null,
    concurrency: env.jobFinderWorkerConcurrency,
  };
}

export { HEARTBEAT_PREFIX };
