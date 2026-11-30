import { Queue } from "bullmq";
import { env } from "../../config/env.config.js";
import { SearchSession } from "../../models/search-session.model.js";
import { createRedisConnection } from "./redis.connection.js";

let queue;
let redis;

export function getJobFinderQueue() {
  if (!queue) {
    redis = createRedisConnection({ maxRetriesPerRequest: 1 });
    queue = new Queue(env.jobFinderQueueName, {
      connection: redis,
      defaultJobOptions: {
        attempts: env.jobFinderMaxRetries,
        backoff: {
          type: "exponential",
          delay: env.jobFinderRetryDelayMs,
        },
        removeOnComplete: {
          age: 24 * 60 * 60,
          count: 1000,
        },
        removeOnFail: {
          age: 30 * 24 * 60 * 60,
          count: 5000,
        },
      },
    });
  }
  return queue;
}

export async function enqueueSearchSession(session) {
  try {
    const searchQueue = getJobFinderQueue();
    const jobId = session.queueJobId || `search-${session._id}`;
    const existingJob = await searchQueue.getJob(jobId);
    if (existingJob) {
      const state = await existingJob.getState();
      if (!["completed", "failed"].includes(state)) return existingJob;
      await existingJob.remove();
    }

    const queuedStates = [
      "waiting",
      "active",
      "delayed",
      "paused",
      "waiting-children",
    ];
    const counts = await searchQueue.getJobCounts(...queuedStates);
    const queuedCount = queuedStates.reduce(
      (total, state) => total + (counts[state] || 0),
      0
    );
    if (queuedCount >= env.jobFinderMaxQueueSize) {
      const error = new Error("job search queue is full; try again later");
      error.status = 503;
      throw error;
    }

    return await searchQueue.add(
      "process-search",
      { sessionId: String(session._id), userId: String(session.profileId) },
      {
        jobId,
        attempts: env.jobFinderMaxRetries,
        backoff: { type: "exponential", delay: env.jobFinderRetryDelayMs },
      }
    );
  } catch (error) {
    if (error.status) throw error;
    const unavailable = new Error("job search queue is unavailable");
    unavailable.status = 503;
    throw unavailable;
  }
}

export async function cancelQueuedJob(jobId) {
  const job = await getJobFinderQueue().getJob(jobId);
  if (!job) return { found: false, removed: false, state: null };
  const state = await job.getState();
  if (["waiting", "delayed", "paused", "waiting-children"].includes(state)) {
    await job.remove();
    return { found: true, removed: true, state };
  }
  return { found: true, removed: false, state };
}

export async function retryFailedQueueJob(jobId) {
  const job = await getJobFinderQueue().getJob(jobId);
  if (!job) return null;
  const state = await job.getState();
  if (state !== "failed") {
    const error = new Error("only failed queue jobs can be retried");
    error.status = 409;
    throw error;
  }
  await job.retry("failed");
  return job;
}

export async function reconcileQueuedSession(session) {
  const job = await enqueueSearchSession(session);
  await SearchSession.updateOne(
    { _id: session._id, status: "QUEUED" },
    { $set: { queueJobId: job.id } }
  );
  return job;
}

export async function getQueueCounts() {
  const counts = await getJobFinderQueue().getJobCounts(
    "waiting",
    "active",
    "delayed",
    "completed",
    "failed",
    "paused"
  );
  return counts;
}

export async function pauseJobFinderQueue() {
  await getJobFinderQueue().pause();
}

export async function resumeJobFinderQueue() {
  await getJobFinderQueue().resume();
}

export async function findQueueJob(jobId) {
  return getJobFinderQueue().getJob(jobId);
}

export async function closeJobFinderQueue() {
  if (queue) {
    await queue.close();
    queue = null;
  }
  if (redis) {
    await redis.quit();
    redis = null;
  }
}

export async function getQueueRedisHealth() {
  const connection = createRedisConnection({ maxRetriesPerRequest: 1 });
  try {
    await connection.ping();
    return { connected: true };
  } catch (error) {
    return { connected: false, error: error.message };
  } finally {
    await connection.quit().catch(() => undefined);
  }
}

export async function getQueueClientForMonitoring() {
  const connection = createRedisConnection({ maxRetriesPerRequest: 1 });
  return connection;
}
