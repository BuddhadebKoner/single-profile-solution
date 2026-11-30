import { Schema, model } from "mongoose";

const actorConfigSchema = new Schema(
  {
    actorKey: { type: String, required: true, unique: true, trim: true },
    enabled: { type: Boolean, required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
  },
  {
    collection: "jobfinder_actor_configs",
    timestamps: true,
    versionKey: false,
  }
);

export const ActorConfig = model("JobFinderActorConfig", actorConfigSchema);
