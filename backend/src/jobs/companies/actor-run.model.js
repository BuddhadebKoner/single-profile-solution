import { Schema, model } from "mongoose";

const actorRunSchema = new Schema(
  {
    actorKey: { type: String, enum: ["ats"], required: true },
    actorId: { type: String, required: true },
    companyNames: [{ type: String }],
    input: { type: Schema.Types.Mixed, required: true },
    itemCount: { type: Number, required: true },
    rawItems: { type: [Schema.Types.Mixed], default: [] },
    createdAt: { type: Date, default: Date.now, immutable: true },
  },
  {
    collection: "jobfinder_actor_runs",
    versionKey: false,
  }
);

export const ActorRun = model("JobFinderActorRun", actorRunSchema);
