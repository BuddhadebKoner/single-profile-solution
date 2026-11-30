import { Schema, model } from "mongoose";

const AVAILABILITY_STATUSES = ["UNVERIFIED", "OPEN", "CLOSED"];
const JOB_STATUSES = ["ACTIVE", "SAVED", "DISMISSED", "EXPIRED"];
const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;

const matchSchema = new Schema(
  {
    score: { type: Number, default: 0 },
    matchedSkills: { type: [{ type: String, trim: true }], default: [] },
    missingSkills: { type: [{ type: String, trim: true }], default: [] },
    locationMatch: { type: Boolean, default: false },
    roleMatch: { type: Boolean, default: false },
  },
  { _id: false }
);

const jobResultSchema = new Schema(
  {
    profileId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    searchSessionId: {
      type: Schema.Types.ObjectId,
      ref: "JobFinderSearchSession",
      required: true,
    },
    externalId: { type: String, required: true, trim: true },
    sourceActor: { type: String, required: true, trim: true },
    atsPlatform: { type: String, required: true, trim: true, lowercase: true },
    company: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, default: null },
    location: { type: String, default: "" },
    isRemote: { type: Boolean, default: false },
    applyUrl: { type: String, required: true, trim: true },
    employmentType: { type: String, default: null },
    postedAt: { type: Date, default: null },
    match: { type: matchSchema, default: () => ({}) },
    availability: {
      type: String,
      enum: AVAILABILITY_STATUSES,
      default: "UNVERIFIED",
      required: true,
    },
    status: {
      type: String,
      enum: JOB_STATUSES,
      default: "ACTIVE",
      required: true,
    },
    collectedAt: { type: Date, default: Date.now, required: true },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + FIFTEEN_DAYS_MS),
    },
  },
  {
    collection: "jobfinder_jobs",
    versionKey: false,
  }
);

jobResultSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
jobResultSchema.index(
  { profileId: 1, sourceActor: 1, externalId: 1 },
  { unique: true }
);

export const JobResult = model("JobFinderJobResult", jobResultSchema);
