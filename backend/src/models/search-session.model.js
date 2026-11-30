import { Schema, model } from "mongoose";

const SESSION_STATUSES = [
  "QUEUED",
  "RUNNING",
  "RETRYING",
  "PROCESSING",
  "COMPLETED",
  "PARTIAL",
  "FAILED",
  "CANCELLED",
];
const ACTOR_RUN_STATUSES = [
  "QUEUED",
  "STARTING",
  "RUNNING",
  "RETRYING",
  "SUCCEEDED",
  "FAILED",
  "TIMED-OUT",
  "CANCELLED",
];
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const actorRunSchema = new Schema(
  {
    attempt: { type: Number, min: 1, default: 1 },
    actorKey: { type: String, required: true, trim: true },
    actorId: { type: String, required: true, trim: true },
    runId: { type: String, default: null },
    datasetId: { type: String, default: null },
    status: {
      type: String,
      enum: ACTOR_RUN_STATUSES,
      default: "QUEUED",
      required: true,
    },
    companiesInput: { type: [{ type: String, trim: true }], default: [] },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    error: { type: String, default: null },
  },
  { _id: false }
);

const totalsSchema = new Schema(
  {
    companiesSelected: { type: Number, min: 0, default: 0 },
    actorsStarted: { type: Number, min: 0, default: 0 },
    jobsCollected: { type: Number, min: 0, default: 0 },
    jobsProcessed: { type: Number, min: 0, default: 0 },
    jobsMatched: { type: Number, min: 0, default: 0 },
    jobsRejected: { type: Number, min: 0, default: 0 },
    duplicateJobsRemoved: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

const searchSessionSchema = new Schema(
  {
    profileId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    activeProfileId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: undefined,
      select: false,
    },
    status: {
      type: String,
      enum: SESSION_STATUSES,
      default: "QUEUED",
      required: true,
    },
    triggeredBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    preferencesSnapshot: {
      type: Schema.Types.Mixed,
      required: true,
      default: () => ({}),
    },
    companiesSelected: {
      type: [{ type: Schema.Types.ObjectId, ref: "JobFinderCompanySource" }],
      default: [],
    },
    actorRuns: { type: [actorRunSchema], default: [] },
    totals: { type: totalsSchema, default: () => ({}) },
    companiesSnapshot: { type: [Schema.Types.Mixed], default: [] },
    warnings: { type: [{ type: String }], default: [] },
    queueJobId: { type: String, default: null },
    cancelRequestedAt: { type: Date, default: null },
    retryCount: { type: Number, min: 0, default: 0 },
    lastError: { type: String, default: null },
    idempotencyKey: { type: String, default: null },
    startedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    workerHeartbeatAt: { type: Date, default: null, select: false },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + THIRTY_DAYS_MS),
    },
  },
  {
    collection: "jobfinder_search_sessions",
    timestamps: true,
    versionKey: false,
  }
);

searchSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
searchSessionSchema.index(
  { activeProfileId: 1 },
  { unique: true, sparse: true }
);

export const SearchSession = model(
  "JobFinderSearchSession",
  searchSessionSchema
);
