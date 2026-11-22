import "dotenv/config";

const nodeEnv = process.env.NODE_ENV || "development";
const jwtSecret = process.env.JWT_SECRET;
if (nodeEnv === "production" && (!jwtSecret || jwtSecret.length < 32)) {
  throw new Error("JWT_SECRET must be set to at least 32 characters in production");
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
};
