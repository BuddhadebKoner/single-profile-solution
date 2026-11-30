import { Schema, model } from "mongoose";

const FIFTEEN_DAYS_MS = 15 * 24 * 60 * 60 * 1000;

const searchSessionJobLinkSchema = new Schema(
  {
    profileId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    searchSessionId: {
      type: Schema.Types.ObjectId,
      ref: "JobFinderSearchSession",
      required: true,
    },
    jobResultId: {
      type: Schema.Types.ObjectId,
      ref: "JobFinderJobResult",
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      default: () => new Date(Date.now() + FIFTEEN_DAYS_MS),
    },
  },
  {
    collection: "jobfinder_search_session_job_links",
    timestamps: true,
    versionKey: false,
  }
);

searchSessionJobLinkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
searchSessionJobLinkSchema.index(
  { searchSessionId: 1, jobResultId: 1 },
  { unique: true }
);
searchSessionJobLinkSchema.index({ profileId: 1, searchSessionId: 1 });

export const SearchSessionJobLink = model(
  "JobFinderSearchSessionJobLink",
  searchSessionJobLinkSchema
);
