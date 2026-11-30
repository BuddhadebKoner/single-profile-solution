import { isValidObjectId } from "mongoose";
import { env } from "../../config/env.config.js";
import { ACTOR_REGISTRY } from "../../actor-platform/actor-registry.config.js";
import { ActorConfig } from "../../models/actor-config.model.js";
import { ActorExecution } from "../../models/actor-execution.model.js";
import { AdminAuditLog } from "../../models/admin-audit-log.model.js";
import { SearchSession } from "../../models/search-session.model.js";
import {
  cancelQueuedJob,
  findQueueJob,
  getQueueClientForMonitoring,
  getQueueCounts,
  getQueueRedisHealth,
  pauseJobFinderQueue,
  resumeJobFinderQueue,
  retryFailedQueueJob,
} from "./job-finder.queue.js";

const HEARTBEAT_PREFIX = "jobfinder:worker:heartbeat:";
const WORKER_SUPPORTED_ACTORS = new Set(["ats"]);

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function writeAudit(
  adminUserId,
  action,
  entityType,
  entityId,
  details = {}
) {
  await AdminAuditLog.create({
    adminUserId,
    action,
    entityType,
    entityId: entityId == null ? null : String(entityId),
    details,
  });
}

async function getWorkerHeartbeats() {
  const redis = await getQueueClientForMonitoring();
  try {
    const workers = [];
    let cursor = "0";
    do {
      const [nextCursor, keys] = await redis.scan(
        cursor,
        "MATCH",
        `${HEARTBEAT_PREFIX}*`,
        "COUNT",
        100
      );
      cursor = nextCursor;
      if (keys.length) {
        const values = await redis.mget(...keys);
        for (const value of values) {
          if (!value) continue;
          try {
            workers.push(JSON.parse(value));
          } catch {
            console.warn("Ignoring malformed Job Finder worker heartbeat");
          }
        }
      }
    } while (cursor !== "0");
    return workers;
  } finally {
    await redis.quit();
  }
}

export async function getMonitoringOverview() {
  const [redisHealth, queueCounts, workers] = await Promise.allSettled([
    getQueueRedisHealth(),
    getQueueCounts(),
    getWorkerHeartbeats(),
  ]);
  const [sessions, executions, actorConfigs] = await Promise.all([
    SearchSession.find().sort({ createdAt: -1 }).limit(10).lean(),
    ActorExecution.find().sort({ createdAt: -1 }).limit(10).lean(),
    ActorConfig.find().lean(),
  ]);
  const actorConfigByKey = new Map(
    actorConfigs.map((actorConfig) => [actorConfig.actorKey, actorConfig])
  );

  return {
    redis:
      redisHealth.status === "fulfilled" && redisHealth.value.connected
        ? { connected: true }
        : { connected: false },
    queue:
      queueCounts.status === "fulfilled"
        ? { available: true, counts: queueCounts.value }
        : { available: false },
    workers: workers.status === "fulfilled" ? workers.value : [],
    workerLookupAvailable: workers.status === "fulfilled",
    mongoConnected: SearchSession.db.readyState === 1,
    sessions,
    executions,
    actors: Object.entries(ACTOR_REGISTRY).map(([actorKey, actor]) => ({
      actorKey,
      actorId: actor.actorId,
      category: actor.category,
      workerSupported: WORKER_SUPPORTED_ACTORS.has(actorKey),
      enabled: actorConfigByKey.get(actorKey)?.enabled ?? actor.enabled,
    })),
    refreshIntervalMs: env.adminMonitorRefreshMs,
  };
}

export async function listAdminSessions({ status, limit = 50, before } = {}) {
  const query = {};
  if (typeof status === "string" && status.trim()) query.status = status.trim();
  if (before && isValidObjectId(before)) query._id = { $lt: before };
  return SearchSession.find(query)
    .sort({ _id: -1 })
    .limit(Math.min(Math.max(Number(limit) || 50, 1), 100))
    .lean();
}

export async function listActorExecutions({ status, limit = 50 } = {}) {
  const query = {};
  if (typeof status === "string" && status.trim()) query.status = status.trim();
  return ActorExecution.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 50, 1), 100))
    .lean();
}

export async function getAdminErrors(limit = 50) {
  const [executions, sessions] = await Promise.all([
    ActorExecution.find({ errorDetails: { $exists: true, $ne: [] } })
      .sort({ updatedAt: -1 })
      .limit(Math.min(Math.max(Number(limit) || 50, 1), 100))
      .select(
        "searchSessionId userId actorKey actorName runId status errorDetails attempts updatedAt"
      )
      .lean(),
    SearchSession.find({ lastError: { $ne: null } })
      .sort({ updatedAt: -1 })
      .limit(Math.min(Math.max(Number(limit) || 50, 1), 100))
      .select("profileId status lastError retryCount createdAt updatedAt")
      .lean(),
  ]);
  return { executions, sessions };
}

export async function getUsageStats() {
  const [byActor, totals] = await Promise.all([
    ActorExecution.aggregate([
      {
        $group: {
          _id: "$actorKey",
          executions: { $sum: 1 },
          collectedRecords: { $sum: "$collectedRecords" },
          processedRecords: { $sum: "$processedRecords" },
          jobsMatched: { $sum: "$jobsMatched" },
          computeUnits: { $sum: { $ifNull: ["$usage.computeUnits", 0] } },
          usageUsd: { $sum: { $ifNull: ["$usage.usageTotalUsd", 0] } },
        },
      },
      { $sort: { executions: -1 } },
    ]),
    SearchSession.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          jobsCollected: { $sum: "$totals.jobsCollected" },
          jobsMatched: { $sum: "$totals.jobsMatched" },
        },
      },
    ]),
  ]);
  return { byActor, sessionsByStatus: totals };
}

export async function getAdminSessionDetails(sessionId) {
  if (!isValidObjectId(sessionId))
    throw httpError("invalid search session id", 400);
  const session = await SearchSession.findById(sessionId).lean();
  if (!session) throw httpError("search session not found", 404);
  const actorExecutions = await ActorExecution.find({
    searchSessionId: session._id,
  })
    .sort({ createdAt: 1 })
    .lean();
  return { session, actorExecutions };
}

export async function retrySession(adminUserId, sessionId) {
  if (!isValidObjectId(sessionId))
    throw httpError("invalid search session id", 400);
  const session = await SearchSession.findById(sessionId);
  if (!session) throw httpError("search session not found", 404);
  if (!["FAILED", "PARTIAL"].includes(session.status)) {
    throw httpError("only failed or partial sessions can be retried", 409);
  }
  const active = await SearchSession.findOne({
    profileId: session.profileId,
    activeProfileId: session.profileId,
    _id: { $ne: session._id },
  });
  if (active) throw httpError("this user already has an active search", 409);

  const jobId = session.queueJobId || `search-${session._id}`;
  const job = await findQueueJob(jobId);
  if (!job || (await job.getState()) !== "failed") {
    throw httpError("failed queue job is no longer available for retry", 409);
  }
  await retryFailedQueueJob(jobId);
  await SearchSession.updateOne(
    { _id: session._id },
    {
      $set: {
        status: "RETRYING",
        activeProfileId: session.profileId,
        cancelRequestedAt: null,
        completedAt: null,
      },
      $unset: { lastError: "", workerHeartbeatAt: "" },
    }
  );
  await writeAudit(adminUserId, "retry-session", "search-session", sessionId);
  return SearchSession.findById(sessionId).lean();
}

export async function cancelSession(adminUserId, sessionId) {
  if (!isValidObjectId(sessionId))
    throw httpError("invalid search session id", 400);
  const session = await SearchSession.findById(sessionId).lean();
  if (!session) throw httpError("search session not found", 404);
  if (
    !["QUEUED", "RUNNING", "RETRYING", "PROCESSING"].includes(session.status)
  ) {
    throw httpError("search session is not active", 409);
  }
  const result = await cancelQueuedJob(
    session.queueJobId || `search-${session._id}`
  );
  if (
    result.removed ||
    ((!result.found || ["completed", "failed"].includes(result.state)) &&
      session.status === "QUEUED")
  ) {
    await SearchSession.updateOne(
      { _id: session._id },
      {
        $set: { status: "CANCELLED", completedAt: new Date() },
        $unset: { activeProfileId: "", workerHeartbeatAt: "" },
      }
    );
  } else {
    await SearchSession.updateOne(
      { _id: session._id },
      { $set: { cancelRequestedAt: new Date() } }
    );
  }
  await writeAudit(adminUserId, "cancel-session", "search-session", sessionId);
  return SearchSession.findById(sessionId).lean();
}

export async function pauseQueue(adminUserId) {
  await pauseJobFinderQueue();
  await writeAudit(adminUserId, "pause-queue", "queue", env.jobFinderQueueName);
}

export async function resumeQueue(adminUserId) {
  await resumeJobFinderQueue();
  await writeAudit(
    adminUserId,
    "resume-queue",
    "queue",
    env.jobFinderQueueName
  );
}

export async function setActorEnabled(adminUserId, actorKey, enabled) {
  if (!Object.prototype.hasOwnProperty.call(ACTOR_REGISTRY, actorKey)) {
    throw httpError("actor is not in the approved registry", 404);
  }
  if (!WORKER_SUPPORTED_ACTORS.has(actorKey)) {
    throw httpError(
      "actor is registered but not wired into the job-search worker",
      409
    );
  }
  if (typeof enabled !== "boolean") {
    throw httpError("enabled must be a boolean", 400);
  }
  await ActorConfig.findOneAndUpdate(
    { actorKey },
    { $set: { enabled, updatedBy: adminUserId } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  await writeAudit(
    adminUserId,
    enabled ? "enable-actor" : "disable-actor",
    "actor",
    actorKey,
    {
      enabled,
    }
  );
  return { actorKey, enabled };
}

export async function getRecentAuditLogs(limit = 50) {
  return AdminAuditLog.find()
    .sort({ createdAt: -1 })
    .limit(Math.min(Math.max(Number(limit) || 50, 1), 100))
    .lean();
}
