import { User } from "../models/user.model.js";
import { env } from "../config/env.config.js";
import { signToken } from "../utils/jwt.util.js";
import { generateOtp, hashOtp, verifyOtpHash } from "../utils/otp.util.js";
import { sendOtpEmail } from "../utils/email.util.js";

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function safeUser(user) {
  const value = typeof user.toObject === "function"
    ? user.toObject({ versionKey: false })
    : { ...user };
  for (const key of [
    "password",
    "otp",
    "otpExpiresAt",
    "otpSentAt",
    "otpAttempts",
    "resetOtp",
    "resetOtpExpiresAt",
    "resetOtpSentAt",
    "resetOtpAttempts",
    "pendingEmail",
    "pendingEmailOtp",
    "pendingEmailOtpExpiresAt",
    "pendingEmailOtpSentAt",
    "pendingEmailOtpAttempts",
    "tokenVersion",
    "passwordChangedAt",
  ]) {
    delete value[key];
  }
  return value;
}

function otpExpires() {
  return new Date(Date.now() + env.otpExpiresMinutes * 60 * 1000);
}

function canResend(sentAt) {
  if (!sentAt) return true;
  return Date.now() - sentAt.getTime() >= env.otpResendSeconds * 1000;
}

export async function registerUser({ name, email, password }) {
  const existing = await User.findOne({ email });
  if (existing) throw httpError("email already in use", 409);

  const otp = generateOtp();
  const now = new Date();
  const user = await User.create({
    name,
    email,
    password,
    isVerified: false,
    otp: hashOtp(otp),
    otpExpiresAt: otpExpires(),
    otpSentAt: now,
    otpAttempts: 0,
  });

  await sendOtpEmail({
    to: email,
    subject: "Verify your email",
    otp,
    purpose: "email verification",
  });
  return safeUser(user);
}

export async function verifyEmail({ email, otp }) {
  const user = await User.findOne({ email }).select(
    "+otp +otpExpiresAt +otpSentAt +otpAttempts"
  );
  if (!user) throw httpError("invalid or expired OTP", 400);
  if (user.isVerified) throw httpError("email is already verified", 409);
  if (!user.otp || !user.otpExpiresAt) {
    throw httpError("invalid or expired OTP", 400);
  }
  if (user.otpExpiresAt.getTime() < Date.now()) {
    user.otp = undefined;
    user.otpExpiresAt = undefined;
    user.otpAttempts = 0;
    await user.save();
    throw httpError("OTP has expired", 400);
  }
  if ((user.otpAttempts || 0) >= env.otpMaxAttempts) {
    throw httpError("too many invalid OTP attempts", 423);
  }
  if (!verifyOtpHash(otp, user.otp)) {
    user.otpAttempts = (user.otpAttempts || 0) + 1;
    await user.save();
    throw httpError("invalid OTP", 400);
  }

  user.isVerified = true;
  user.otp = undefined;
  user.otpExpiresAt = undefined;
  user.otpSentAt = undefined;
  user.otpAttempts = 0;
  await user.save();
  return safeUser(user);
}

export async function resendVerificationOtp(email) {
  const user = await User.findOne({ email }).select("+otpSentAt");
  if (!user) return;
  if (user.isVerified) throw httpError("email is already verified", 409);
  if (!canResend(user.otpSentAt)) {
    throw httpError("please wait before requesting another OTP", 429);
  }

  const otp = generateOtp();
  user.otp = hashOtp(otp);
  user.otpExpiresAt = otpExpires();
  user.otpSentAt = new Date();
  user.otpAttempts = 0;
  await user.save();
  await sendOtpEmail({
    to: user.email,
    subject: "Verify your email",
    otp,
    purpose: "email verification",
  });
}

export async function loginUser({ email, password }) {
  const user = await User.findOne({ email }).select(
    "+password +tokenVersion"
  );
  if (!user) throw httpError("invalid credentials", 401);

  const isMatch = await user.comparePassword(password);
  if (!isMatch) throw httpError("invalid credentials", 401);
  if (!user.isVerified) throw httpError("email is not verified", 403);

  const token = signToken({
    id: user._id.toString(),
    tokenVersion: user.tokenVersion || 0,
  });
  return { token, user: safeUser(user) };
}

export async function forgotPassword(email) {
  const user = await User.findOne({ email }).select(
    "+resetOtpSentAt +resetOtpAttempts"
  );
  if (!user) return;
  if (!canResend(user.resetOtpSentAt)) return;

  const otp = generateOtp();
  user.resetOtp = hashOtp(otp);
  user.resetOtpExpiresAt = otpExpires();
  user.resetOtpSentAt = new Date();
  user.resetOtpAttempts = 0;
  await user.save();

  await sendOtpEmail({
    to: user.email,
    subject: "Reset your password",
    otp,
    purpose: "password reset",
  });
}

export async function resetPassword({ email, otp, password }) {
  const user = await User.findOne({ email }).select(
    "+resetOtp +resetOtpExpiresAt +resetOtpAttempts +password +tokenVersion"
  );
  if (!user || !user.resetOtp || !user.resetOtpExpiresAt) {
    throw httpError("invalid or expired OTP", 400);
  }
  if (user.resetOtpExpiresAt.getTime() < Date.now()) {
    user.resetOtp = undefined;
    user.resetOtpExpiresAt = undefined;
    user.resetOtpAttempts = 0;
    await user.save();
    throw httpError("OTP has expired", 400);
  }
  if ((user.resetOtpAttempts || 0) >= env.otpMaxAttempts) {
    throw httpError("too many invalid OTP attempts", 423);
  }
  if (!verifyOtpHash(otp, user.resetOtp)) {
    user.resetOtpAttempts = (user.resetOtpAttempts || 0) + 1;
    await user.save();
    throw httpError("invalid OTP", 400);
  }

  user.password = password;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.passwordChangedAt = new Date();
  user.resetOtp = undefined;
  user.resetOtpExpiresAt = undefined;
  user.resetOtpSentAt = undefined;
  user.resetOtpAttempts = 0;
  await user.save();
}
