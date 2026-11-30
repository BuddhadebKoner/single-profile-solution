import "dotenv/config";

function positiveInteger(name, fallback) {
  const value = Number(process.env[name]);
  if (!Number.isInteger(value) || value <= 0) return fallback;
  return value;
}

function booleanValue(name) {
  return process.env[name]?.trim().toLowerCase() === "true";
}

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET;
if (nodeEnv === "production" && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error(
    "JWT_SECRET must be set to at least 32 characters in production"
  );
}
if (!process.env.MONGODB_URI && nodeEnv === "production") {
  throw new Error("MONGODB_URI is required in production");
}

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv,
  mongoUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/my-api",
  jwtSecret: jwtSecret || "development-only-secret-change-me",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "1h",
  otpPepper: process.env.OTP_PEPPER || "development-only-otp-pepper",
  corsOrigins: (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  smtpHost: process.env.SMTP_HOST,
  smtpPort: Number(process.env.SMTP_PORT) || 587,
  smtpSecure: process.env.SMTP_SECURE === "true",
  smtpUser: process.env.SMTP_USER,
  smtpPass: process.env.SMTP_PASS,
  emailFrom: process.env.EMAIL_FROM || "no-reply@example.com",
  otpExpiresMinutes: Number(process.env.OTP_EXPIRES_MINUTES) || 10,
  otpResendSeconds: Number(process.env.OTP_RESEND_SECONDS) || 60,
  otpMaxAttempts: Number(process.env.OTP_MAX_ATTEMPTS) || 5,
  adminEmails: (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
  apifyApiToken: process.env.APIFY_API_TOKEN || "",
  apifyBaseUrl: (
    process.env.APIFY_BASE_URL || "https://api.apify.com/v2"
  ).replace(/\/+$/, ""),
  apifyTimeoutSeconds: positiveInteger("APIFY_TIMEOUT_SECONDS", 840),
  apifySyncTimeoutSeconds: positiveInteger("APIFY_SYNC_TIMEOUT_SECONDS", 120),
  apifyPollIntervalMs: positiveInteger("APIFY_POLL_INTERVAL_MS", 10_000),
  redis: {
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: positiveInteger("REDIS_PORT", 6379),
    username: process.env.REDIS_USERNAME || undefined,
    password: process.env.REDIS_PASSWORD || undefined,
    db: Number.isInteger(Number(process.env.REDIS_DB))
      ? Number(process.env.REDIS_DB)
      : 0,
    tls: booleanValue("REDIS_TLS"),
  },
  jobFinderQueueName: process.env.JOB_FINDER_QUEUE_NAME || "job-finder",
  jobFinderWorkerConcurrency: positiveInteger(
    "JOB_FINDER_WORKER_CONCURRENCY",
    1
  ),
  jobFinderMaxRetries: positiveInteger("JOB_FINDER_MAX_RETRIES", 3),
  jobFinderRetryDelayMs: positiveInteger("JOB_FINDER_RETRY_DELAY_MS", 30_000),
  jobFinderMaxQueueSize: Math.min(
    20,
    positiveInteger("JOB_FINDER_MAX_QUEUE_SIZE", 20)
  ),
  jobFinderMaxConcurrentApifyRuns: positiveInteger(
    "JOB_FINDER_MAX_CONCURRENT_APIFY_RUNS",
    1
  ),
  jobFinderMaxCompanies: positiveInteger("JOB_SEARCH_MAX_COMPANIES", 50),
  jobFinderMaxItems: positiveInteger("JOB_SEARCH_MAX_ITEMS", 1000),
  jobFinderTempRetentionHours: positiveInteger(
    "JOB_FINDER_TEMP_RETENTION_HOURS",
    24
  ),
  workerShutdownTimeoutMs: positiveInteger(
    "WORKER_SHUTDOWN_TIMEOUT_MS",
    30_000
  ),
  adminMonitorRefreshMs: positiveInteger("ADMIN_MONITOR_REFRESH_MS", 5000),
  logLevel: process.env.LOG_LEVEL || "info",
};
