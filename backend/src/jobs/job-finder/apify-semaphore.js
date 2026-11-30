import { randomUUID } from "node:crypto";
import { env } from "../../config/env.config.js";

const LEASE_MS = Math.max(
  15 * 60 * 1000,
  (env.apifyTimeoutSeconds + 120) * 1000
);
const RELEASE_SCRIPT =
  "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export async function acquireApifySlot(redis, isCancelled) {
  const token = randomUUID();
  while (true) {
    if (await isCancelled()) {
      const error = new Error("Job search was cancelled");
      error.cancelled = true;
      throw error;
    }

    for (
      let index = 0;
      index < env.jobFinderMaxConcurrentApifyRuns;
      index += 1
    ) {
      const key = `jobfinder:apify:slot:${index}`;
      const acquired = await redis.set(key, token, "PX", LEASE_MS, "NX");
      if (acquired === "OK") {
        return async () => {
          await redis.eval(RELEASE_SCRIPT, 1, key, token);
        };
      }
    }
    await sleep(1000);
  }
}
