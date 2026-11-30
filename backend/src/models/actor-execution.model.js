import { Schema, model } from "mongoose";

const EXECUTION_STATUSES = [
  "QUEUED",
  "STARTING",
  "RUNNING",
  "RETRYING",
  "SUCCEEDED",
  "FAILED",
  "TIMED-OUT",
  "CANCELLED",
];

const attemptSchema = new Schema(
  {
    attempt: { type: Number, required: true },
    runId: { type: String, default: null },
    datasetId: { type: String, default: null },
    status: { type: String, enum: EXECUTION_STATUSES, required: true },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    error: { type: String, default: null },
  },
  { _id: false }
);

const actorExecutionSchema = new Schema(
  {
    executionKey: { type: String, required: true, unique: true },
    searchSessionId: {
      type: Schema.Types.ObjectId,
      ref: "JobFinderSearchSession",
      required: true,
      index: true,
    },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorKey: { type: String, required: true, trim: true },
    actorName: { type: String, required: true, trim: true },
    actorId: { type: String, required: true, trim: true },
    runId: { type: String, default: null },
    datasetId: { type: String, default: null },
    status: {
      type: String,
      enum: EXECUTION_STATUSES,
      required: true,
      default: "QUEUED",
    },
    companiesInput: { type: [{ type: String, trim: true }], default: [] },
    attempts: { type: [attemptSchema], default: [] },
    retryCount: { type: Number, min: 0, default: 0 },
    collectedRecords: { type: Number, min: 0, default: 0 },
    processedRecords: { type: Number, min: 0, default: 0 },
    duplicateJobsRemoved: { type: Number, min: 0, default: 0 },
    jobsMatched: { type: Number, min: 0, default: 0 },
    jobsRejected: { type: Number, min: 0, default: 0 },
    errorDetails: [{ type: String }],
    usage: { type: Schema.Types.Mixed, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    durationMs: { type: Number, min: 0, default: null },
    expiresAt: { type: Date, required: true },
  },
  {
    collection: "jobfinder_actor_executions",
    timestamps: true,
    versionKey: false,
  }
);

actorExecutionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
actorExecutionSchema.index({ searchSessionId: 1, createdAt: -1 });
actorExecutionSchema.index({ status: 1, updatedAt: -1 });

export const ActorExecution = model(
  "JobFinderActorExecution",
  actorExecutionSchema
);
