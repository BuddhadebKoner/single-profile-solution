import IORedis from "ioredis";
import { env } from "../../config/env.config.js";

export function createRedisConnection({ maxRetriesPerRequest = null } = {}) {
  return new IORedis({
    host: env.redis.host,
    port: env.redis.port,
    username: env.redis.username,
    password: env.redis.password,
    db: env.redis.db,
    ...(env.redis.tls ? { tls: {} } : {}),
    maxRetriesPerRequest,
    enableReadyCheck: true,
    retryStrategy(attempt) {
      return Math.min(attempt * 500, 5000);
    },
  });
}
