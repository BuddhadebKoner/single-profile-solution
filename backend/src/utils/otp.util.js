import crypto from "node:crypto";
import { env } from "../config/env.config.js";

export function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtp(otp) {
  return crypto
    .createHmac("sha256", env.otpPepper)
    .update(String(otp))
    .digest("hex");
}

export function verifyOtpHash(otp, hash) {
  if (!hash || typeof otp !== "string") return false;
  const candidate = Buffer.from(hashOtp(otp), "hex");
  const actual = Buffer.from(hash, "hex");
  return candidate.length === actual.length && crypto.timingSafeEqual(candidate, actual);
}