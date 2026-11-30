import { connectDB } from "./src/utils/database.util.js";
import {
  startJobFinderWorker,
  stopJobFinderWorker,
} from "./src/jobs/job-finder/job-finder.worker.js";
import { env } from "./src/config/env.config.js";

await connectDB();
await startJobFinderWorker();
console.log("Job Finder worker is ready");

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal} received; stopping Job Finder worker`);
  const timeout = setTimeout(() => {
    console.error("Job Finder worker shutdown timed out");
    process.exit(1);
  }, env.workerShutdownTimeoutMs + 5000);
  timeout.unref();
  try {
    await stopJobFinderWorker();
    process.exitCode = 0;
  } catch (error) {
    console.error("Job Finder worker shutdown failed:", error.message);
    process.exitCode = 1;
  } finally {
    clearTimeout(timeout);
    process.exit();
  }
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
