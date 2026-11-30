import { UnrecoverableError } from "bullmq";
import { env } from "../../config/env.config.js";
import { ACTOR_REGISTRY } from "../../actor-platform/actor-registry.config.js";
import {
  abortActorRun,
  getActorRun,
  getDatasetItemsPage,
  startActor,
} from "../../actor-platform/apify.async-client.js";
import { AtsInputAdapter } from "../../actor-platform/adapters/scraper/ats/ats.input.js";
import { AtsOutputAdapter } from "../../actor-platform/adapters/scraper/ats/ats.output.js";
import { ActorConfig } from "../../models/actor-config.model.js";
import { ActorExecution } from "../../models/actor-execution.model.js";
import { SearchSession } from "../../models/search-session.model.js";
import { TemporaryMatchedJob } from "../../models/temporary-matched-job.model.js";
import { acquireApifySlot } from "./apify-semaphore.js";
import { isJobMatch, scoreJobMatch } from "./job-matching.js";
import { persistMatchedJobs } from "./job-result-persistence.js";

export { isJobMatch, scoreJobMatch } from "./job-matching.js";

const DATASET_PAGE_SIZE = 500;
const MAX_ACTOR_WAIT_MS = Math.max(
  15 * 60 * 1000,
  (env.apifyTimeoutSeconds + 120) * 1000
);
const ACTOR_EXECUTION_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;
const TEMP_RETENTION_MS = env.jobFinderTempRetentionHours * 60 * 60 * 1000;
const inputAdapter = new AtsInputAdapter();
const outputAdapter = new AtsOutputAdapter();

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export function buildJobFinderActorInput(session) {
  const input = inputAdapter.buildInput(session.companiesSnapshot);
  input.includeDescription = true;
  input.maxResultsPerCompany = 100;
  input.maxItems = env.jobFinderMaxItems;
  inputAdapter.validateInput(input);
  return input;
}

async function updateSession(sessionId, update) {
  await SearchSession.updateOne({ _id: sessionId }, update);
}

async function isSessionCancelled(sessionId) {
  const session = await SearchSession.findById(sessionId)
    .select("cancelRequestedAt")
    .lean();
  return Boolean(session?.cancelRequestedAt);
}

async function recordAttemptStart(execution, attempt) {
  const now = new Date();
  execution.startedAt = execution.startedAt || now;
  const entry = {
    attempt,
    status: "STARTING",
    startedAt: now,
  };
  await ActorExecution.updateOne(
    { _id: execution._id },
    {
      $set: {
        status: "STARTING",
        startedAt: execution.startedAt,
        completedAt: null,
        retryCount: Math.max(0, attempt - 1),
      },
      $push: { attempts: entry },
    }
  );
  await SearchSession.updateOne(
    { _id: execution.searchSessionId },
    {
      $set: { status: "RUNNING" },
      $push: {
        actorRuns: {
          attempt,
          actorKey: execution.actorKey,
          actorId: execution.actorId,
          status: "STARTING",
          companiesInput: execution.companiesInput,
          startedAt: now,
        },
      },
    }
  );
}

async function persistStartedRun(execution, attempt, run) {
  const now = new Date();
  let actorRunSaved = false;
  try {
    const saved = await ActorExecution.updateOne(
      { _id: execution._id },
      {
        $set: {
          status: "RUNNING",
          runId: run.runId,
          datasetId: run.datasetId,
          "attempts.$[attemptEntry].status": "RUNNING",
          "attempts.$[attemptEntry].runId": run.runId,
          "attempts.$[attemptEntry].datasetId": run.datasetId,
        },
      },
      { arrayFilters: [{ "attemptEntry.attempt": attempt }] }
    );
    if (!saved.matchedCount) {
      throw new Error("Actor execution record was not found");
    }
    actorRunSaved = true;
  } catch (error) {
    console.error("Apify run started but run metadata could not be saved", {
      actorId: execution.actorId,
      runId: run.runId,
      error: error.message,
    });
    const ambiguous = new UnrecoverableError(
      `Apify run ${run.runId} started, but its run ID could not be persisted. Do not retry automatically.`
    );
    ambiguous.ambiguousStart = true;
    throw ambiguous;
  }

  if (actorRunSaved) {
    try {
      await SearchSession.updateOne(
        {
          _id: execution.searchSessionId,
          actorRuns: {
            $elemMatch: { actorKey: execution.actorKey, attempt },
          },
        },
        {
          $set: {
            "actorRuns.$[actorRun].runId": run.runId,
            "actorRuns.$[actorRun].datasetId": run.datasetId,
            "actorRuns.$[actorRun].status": "RUNNING",
            "actorRuns.$[actorRun].startedAt": now,
          },
          $inc: { "totals.actorsStarted": 1 },
        },
        {
          arrayFilters: [
            {
              "actorRun.actorKey": execution.actorKey,
              "actorRun.attempt": attempt,
            },
          ],
        }
      );
    } catch (error) {
      const recoverable = new Error(
        `Apify run ${run.runId} was saved, but session progress could not be updated: ${error.message}`
      );
      recoverable.recoverableWithRun = true;
      throw recoverable;
    }
  }
}

async function pollRun(execution, runId, job) {
  const deadline = Date.now() + MAX_ACTOR_WAIT_MS;
  while (Date.now() < deadline) {
    if (await isSessionCancelled(execution.searchSessionId)) {
      await abortActorRun(runId);
      const error = new Error("Job search was cancelled");
      error.cancelled = true;
      throw error;
    }
    const run = await getActorRun(runId);
    if (run.status === "SUCCEEDED") return run;
    if (["FAILED", "ABORTED", "TIMED-OUT"].includes(run.status)) {
      const error = new Error(
        run.statusMessage || `Apify actor run ${run.status.toLowerCase()}`
      );
      error.actorStatus = run.status === "TIMED-OUT" ? "TIMED-OUT" : "FAILED";
      throw error;
    }
    await job.updateProgress({
      stage: "actor-running",
      actorKey: execution.actorKey,
      runId,
      status: run.status,
    });
    await sleep(env.apifyPollIntervalMs);
  }
  const error = new Error(
    `Actor did not finish within ${Math.round(MAX_ACTOR_WAIT_MS / 60_000)} minutes`
  );
  error.actorStatus = "TIMED-OUT";
  try {
    await abortActorRun(runId);
  } catch (abortError) {
    error.message = `${error.message}; Apify abort failed: ${abortError.message}`;
  }
  throw error;
}

async function fetchDataset(datasetId, job) {
  const records = [];
  for (
    let offset = 0;
    offset < env.jobFinderMaxItems;
    offset += DATASET_PAGE_SIZE
  ) {
    if (await isSessionCancelled(job.data.sessionId)) {
      throw new UnrecoverableError("Job search was cancelled");
    }
    const limit = Math.min(DATASET_PAGE_SIZE, env.jobFinderMaxItems - offset);
    const page = await getDatasetItemsPage(datasetId, offset, limit);
    records.push(...page);
    await job.updateProgress({
      stage: "processing-dataset",
      recordsFetched: records.length,
      maxRecords: env.jobFinderMaxItems,
    });
    if (page.length < limit) break;
  }
  return records;
}

async function createOrGetExecution(session, actor, input) {
  const executionKey = `${session._id}:${actor.key}`;
  const now = new Date();
  return ActorExecution.findOneAndUpdate(
    { executionKey },
    {
      $setOnInsert: {
        executionKey,
        searchSessionId: session._id,
        userId: session.profileId,
        actorKey: actor.key,
        actorName: actor.name,
        actorId: actor.actorId,
        companiesInput: input.companies,
        status: "QUEUED",
        expiresAt: new Date(now.getTime() + ACTOR_EXECUTION_RETENTION_MS),
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );
}

async function processRecords(session, execution, rawRecords, job) {
  const unique = new Set();
  const temporaryWrites = [];
  const matchedJobs = [];
  let processedRecords = 0;
  let collectedRecords = 0;
  let jobsMatched = 0;
  let jobsRejected = 0;
  let duplicateJobsRemoved = 0;
  const tempExpiresAt = new Date(Date.now() + TEMP_RETENTION_MS);
  const resultExpiresAt = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

  for (const raw of rawRecords) {
    processedRecords += 1;
    let normalized;
    try {
      normalized = outputAdapter.normalizeOutput(raw);
    } catch (error) {
      jobsRejected += 1;
      continue;
    }
    if (!normalized) {
      jobsRejected += 1;
      continue;
    }
    collectedRecords += 1;
    const dedupeKey = `${normalized.sourceActor}:${normalized.externalId}`;
    if (unique.has(dedupeKey)) {
      duplicateJobsRemoved += 1;
      continue;
    }
    unique.add(dedupeKey);

    const match = scoreJobMatch(normalized, session.preferencesSnapshot);
    const isMatch = isJobMatch(match);
    if (isMatch) {
      jobsMatched += 1;
      matchedJobs.push({ job: normalized, match });
    } else {
      jobsRejected += 1;
    }
    temporaryWrites.push({
      updateOne: {
        filter: {
          searchSessionId: session._id,
          sourceActor: normalized.sourceActor,
          externalId: normalized.externalId,
        },
        update: {
          $setOnInsert: {
            searchSessionId: session._id,
            actorExecutionId: execution._id,
            profileId: session.profileId,
            externalId: normalized.externalId,
            sourceActor: normalized.sourceActor,
            disposition: isMatch ? "MATCHED" : "REJECTED",
            normalizedJob: normalized,
            match,
            expiresAt: tempExpiresAt,
          },
        },
        upsert: true,
      },
    });
  }

  for (let index = 0; index < temporaryWrites.length; index += 100) {
    await TemporaryMatchedJob.bulkWrite(
      temporaryWrites.slice(index, index + 100),
      { ordered: false }
    );
  }
  duplicateJobsRemoved += await persistMatchedJobs({
    profileId: session.profileId,
    searchSessionId: session._id,
    matches: matchedJobs,
    expiresAt: resultExpiresAt,
  });

  await ActorExecution.updateOne(
    { _id: execution._id },
    {
      $set: {
        collectedRecords,
        processedRecords,
        duplicateJobsRemoved,
        jobsMatched,
        jobsRejected,
      },
    }
  );
  await SearchSession.updateOne(
    { _id: session._id },
    {
      $set: {
        "totals.jobsCollected": collectedRecords,
        "totals.jobsProcessed": processedRecords,
        "totals.jobsMatched": jobsMatched,
        "totals.jobsRejected": jobsRejected,
        "totals.duplicateJobsRemoved": duplicateJobsRemoved,
      },
    }
  );
  await job.updateProgress({
    stage: "complete",
    recordsFetched: rawRecords.length,
    processedRecords,
    jobsMatched,
  });
  return { processedRecords, collectedRecords, jobsMatched, jobsRejected };
}

async function completeExecution(execution, run, attempt, counts) {
  const completedAt = new Date();
  const startedAt = execution.startedAt || completedAt;
  const usage = {
    usageTotalUsd: run.usageTotalUsd ?? null,
    computeUnits: run.stats?.computeUnits ?? null,
  };
  await ActorExecution.updateOne(
    { _id: execution._id },
    {
      $set: {
        status: "SUCCEEDED",
        completedAt,
        durationMs: completedAt.getTime() - startedAt.getTime(),
        usage,
        "attempts.$[attemptEntry].status": "SUCCEEDED",
        "attempts.$[attemptEntry].completedAt": completedAt,
      },
    },
    { arrayFilters: [{ "attemptEntry.attempt": attempt }] }
  );
  await SearchSession.updateOne(
    { _id: execution.searchSessionId },
    {
      $set: {
        "actorRuns.$[actorRun].status": "SUCCEEDED",
        "actorRuns.$[actorRun].completedAt": completedAt,
        status: "PROCESSING",
      },
    },
    {
      arrayFilters: [
        {
          "actorRun.actorKey": execution.actorKey,
          "actorRun.attempt": attempt,
        },
      ],
    }
  );
  return counts;
}

export async function processSearchJob(job, redis) {
  const { sessionId, userId } = job.data;
  const session = await SearchSession.findOne({
    _id: sessionId,
    profileId: userId,
  }).lean();
  if (!session) throw new UnrecoverableError("Search session was not found");
  if (session.cancelRequestedAt) {
    throw new UnrecoverableError("Job search was cancelled");
  }

  const actor = ACTOR_REGISTRY.ats;
  if (!actor.enabled) {
    throw new UnrecoverableError("ATS scraper actor is disabled");
  }
  const actorConfig = await ActorConfig.findOne({ actorKey: "ats" }).lean();
  if (actorConfig?.enabled === false) {
    throw new UnrecoverableError(
      "ATS scraper actor is disabled by an administrator"
    );
  }

  const input = buildJobFinderActorInput(session);
  const execution = await createOrGetExecution(
    session,
    {
      ...actor,
      key: "ats",
      name: "ATS Jobs Scraper",
    },
    input
  );
  const attempt = Math.max(job.attemptsMade + 1, execution.attempts.length + 1);
  const previousAttempt = execution.attempts.at(-1);
  if (previousAttempt?.status === "STARTING" && !previousAttempt.runId) {
    throw new UnrecoverableError(
      "Actor start outcome is ambiguous; not retrying to avoid duplicate Apify charges"
    );
  }

  await updateSession(sessionId, {
    $set: {
      status: "RUNNING",
      startedAt: session.startedAt || new Date(),
      workerHeartbeatAt: new Date(),
    },
  });
  await job.updateProgress({
    stage: "queued",
    actorKey: "ats",
    companies: input.companies.length,
  });

  let releaseSlot;
  let activeRunId = null;
  try {
    releaseSlot = await acquireApifySlot(redis, () =>
      isSessionCancelled(sessionId)
    );
    if (await isSessionCancelled(sessionId)) {
      throw new UnrecoverableError("Job search was cancelled");
    }

    await recordAttemptStart(execution, attempt);
    const resumeExistingRun =
      previousAttempt?.runId &&
      ["RUNNING", "SUCCEEDED"].includes(previousAttempt.status);
    let runId = resumeExistingRun ? previousAttempt.runId : null;
    let datasetId = resumeExistingRun ? previousAttempt.datasetId : null;
    activeRunId = runId;
    let run;
    if (runId) {
      run = await getActorRun(runId);
      if (previousAttempt.attempt !== attempt) {
        await SearchSession.updateOne(
          {
            _id: sessionId,
            actorRuns: {
              $elemMatch: {
                actorKey: execution.actorKey,
                attempt: previousAttempt.attempt,
                runId: null,
              },
            },
          },
          {
            $set: {
              "actorRuns.$[previousRun].runId": runId,
              "actorRuns.$[previousRun].datasetId": datasetId,
              "actorRuns.$[previousRun].status": "RUNNING",
            },
            $inc: { "totals.actorsStarted": 1 },
          },
          {
            arrayFilters: [
              {
                "previousRun.actorKey": execution.actorKey,
                "previousRun.attempt": previousAttempt.attempt,
                "previousRun.runId": null,
              },
            ],
          }
        );
      }
      await SearchSession.updateOne(
        {
          _id: sessionId,
          actorRuns: {
            $elemMatch: { actorKey: execution.actorKey, attempt },
          },
        },
        {
          $set: {
            "actorRuns.$[actorRun].runId": runId,
            "actorRuns.$[actorRun].datasetId": datasetId,
            "actorRuns.$[actorRun].status": "RUNNING",
          },
        },
        {
          arrayFilters: [
            {
              "actorRun.actorKey": execution.actorKey,
              "actorRun.attempt": attempt,
            },
          ],
        }
      );
    } else {
      try {
        run = await startActor(actor.actorId, input);
      } catch (error) {
        const ambiguous = new UnrecoverableError(
          `Actor start did not return a run ID; not retrying an ambiguous start: ${error.message}`
        );
        ambiguous.ambiguousStart = true;
        throw ambiguous;
      }
      runId = run.runId;
      datasetId = run.datasetId;
      activeRunId = runId;
      await persistStartedRun(execution, attempt, run);
    }

    const succeededRun =
      run?.status === "SUCCEEDED"
        ? run
        : await pollRun(
            { ...execution, searchSessionId: sessionId },
            runId,
            job
          );
    datasetId = succeededRun.defaultDatasetId || datasetId;
    const rawRecords = await fetchDataset(datasetId, job);
    const counts = await processRecords(session, execution, rawRecords, job);
    await completeExecution(execution, succeededRun, attempt, counts);

    const latestSession = await SearchSession.findById(sessionId).lean();
    const latestActorRunByKey = new Map();
    for (const actorRun of latestSession?.actorRuns || []) {
      latestActorRunByKey.set(actorRun.actorKey, actorRun);
    }
    const partial =
      (latestSession?.warnings || []).length > 0 ||
      [...latestActorRunByKey.values()].some(
        (actorRun) => actorRun.status !== "SUCCEEDED"
      );
    await SearchSession.updateOne(
      { _id: sessionId },
      {
        $set: {
          status: partial ? "PARTIAL" : "COMPLETED",
          completedAt: new Date(),
        },
        $unset: {
          activeProfileId: "",
          workerHeartbeatAt: "",
          lastError: "",
        },
      }
    );
    return counts;
  } catch (error) {
    if (error.ambiguousStart) {
      throw error;
    }
    if (error.cancelled) {
      await ActorExecution.updateOne(
        { _id: execution._id },
        {
          $set: {
            status: "CANCELLED",
            completedAt: new Date(),
            "attempts.$[attemptEntry].status": "CANCELLED",
            "attempts.$[attemptEntry].completedAt": new Date(),
          },
        },
        { arrayFilters: [{ "attemptEntry.attempt": attempt }] }
      );
      await SearchSession.updateOne(
        {
          _id: sessionId,
          actorRuns: {
            $elemMatch: { actorKey: "ats", attempt },
          },
        },
        {
          $set: {
            status: "CANCELLED",
            completedAt: new Date(),
            "actorRuns.$[actorRun].status": "CANCELLED",
            "actorRuns.$[actorRun].completedAt": new Date(),
          },
          $unset: { activeProfileId: "", workerHeartbeatAt: "" },
        },
        {
          arrayFilters: [
            { "actorRun.actorKey": "ats", "actorRun.attempt": attempt },
          ],
        }
      );
      throw new UnrecoverableError(error.message);
    }
    const endedAt = new Date();
    const status =
      error.recoverableWithRun || (activeRunId && !error.actorStatus)
        ? "RUNNING"
        : error.actorStatus === "TIMED-OUT"
          ? "TIMED-OUT"
          : "FAILED";
    const executionSet = {
      status,
      "attempts.$[attemptEntry].status": status,
      "attempts.$[attemptEntry].error": error.message,
    };
    if (status !== "RUNNING") {
      executionSet.completedAt = endedAt;
      executionSet["attempts.$[attemptEntry].completedAt"] = endedAt;
    }
    await ActorExecution.updateOne(
      { _id: execution._id },
      {
        $set: executionSet,
        $push: { errorDetails: `${endedAt.toISOString()} ${error.message}` },
      },
      { arrayFilters: [{ "attemptEntry.attempt": attempt }] }
    );
    if (status !== "RUNNING") {
      await SearchSession.updateOne(
        {
          _id: sessionId,
          actorRuns: { $elemMatch: { actorKey: "ats", attempt } },
        },
        {
          $set: {
            "actorRuns.$[actorRun].status": status,
            "actorRuns.$[actorRun].error": error.message,
            "actorRuns.$[actorRun].completedAt": endedAt,
          },
        },
        {
          arrayFilters: [
            { "actorRun.actorKey": "ats", "actorRun.attempt": attempt },
          ],
        }
      );
    }
    throw error;
  } finally {
    if (releaseSlot) await releaseSlot();
  }
}

export const jobSearchProcessorConfig = {
  timeoutMs: MAX_ACTOR_WAIT_MS,
  concurrency: env.jobFinderWorkerConcurrency,
};
