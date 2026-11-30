import mongoose from "mongoose";
import { env } from "../config/env.config.js";
import { JobResult } from "../models/job-result.model.js";
import { SearchSession } from "../models/search-session.model.js";
import { ActorExecution } from "../models/actor-execution.model.js";
import { TemporaryMatchedJob } from "../models/temporary-matched-job.model.js";
import { AdminAuditLog } from "../models/admin-audit-log.model.js";
import { ActorConfig } from "../models/actor-config.model.js";
import { SearchSessionJobLink } from "../models/search-session-job-link.model.js";

export async function connectDB() {
  try {
    await mongoose.connect(env.mongoUri);
    await Promise.all([
      SearchSession.init(),
      JobResult.init(),
      ActorExecution.init(),
      TemporaryMatchedJob.init(),
      AdminAuditLog.init(),
      ActorConfig.init(),
      SearchSessionJobLink.init(),
    ]);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  }
}
