import nodemailer from "nodemailer";
import { env } from "../config/env.config.js";

export async function sendOtpEmail({ to, subject, otp, purpose }) {
  if (!env.smtpHost) {
    if (env.nodeEnv === "production") {
      throw new Error("Email delivery is not configured");
    }
    console.log(`[DEV EMAIL] ${to}: ${purpose} OTP ${otp}`);
    return;
  }

  const transport = nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: env.smtpUser
      ? { user: env.smtpUser, pass: env.smtpPass }
      : undefined,
  });

  await transport.sendMail({
    from: env.emailFrom,
    to,
    subject,
    text: `Your ${purpose} OTP is ${otp}. It expires in ${env.otpExpiresMinutes} minutes.`,
  });
}
