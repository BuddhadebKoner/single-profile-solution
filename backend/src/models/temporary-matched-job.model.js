import { Schema, model } from "mongoose";

const temporaryMatchedJobSchema = new Schema(
  {
    searchSessionId: {
      type: Schema.Types.ObjectId,
      ref: "JobFinderSearchSession",
      required: true,
    },
    actorExecutionId: {
      type: Schema.Types.ObjectId,
      ref: "JobFinderActorExecution",
      required: true,
    },
    profileId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    externalId: { type: String, required: true, trim: true },
    sourceActor: { type: String, required: true, trim: true },
    disposition: {
      type: String,
      enum: ["MATCHED", "REJECTED", "DUPLICATE"],
      required: true,
    },
    normalizedJob: { type: Schema.Types.Mixed, required: true },
    match: { type: Schema.Types.Mixed, default: null },
    expiresAt: { type: Date, required: true },
  },
  {
    collection: "jobfinder_temporary_matched_jobs",
    timestamps: true,
    versionKey: false,
  }
);

temporaryMatchedJobSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
temporaryMatchedJobSchema.index(
  { searchSessionId: 1, sourceActor: 1, externalId: 1 },
  { unique: true }
);

export const TemporaryMatchedJob = model(
  "JobFinderTemporaryMatchedJob",
  temporaryMatchedJobSchema
);
