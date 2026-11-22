import { User } from "../models/user.model.js";
import { env } from "../config/env.config.js";
import { generateOtp, hashOtp, verifyOtpHash } from "../utils/otp.util.js";
import { sendOtpEmail } from "../utils/email.util.js";

function safeUser(user) {
  const value = user.toObject({ versionKey: false });
  const sensitive = [
    "password", "otp", "otpExpiresAt", "otpSentAt", "otpAttempts",
    "resetOtp", "resetOtpExpiresAt", "resetOtpSentAt", "resetOtpAttempts",
    "pendingEmail", "pendingEmailOtp", "pendingEmailOtpExpiresAt",
    "pendingEmailOtpSentAt", "pendingEmailOtpAttempts", "tokenVersion",
    "passwordChangedAt",
  ];
  sensitive.forEach((key) => delete value[key]);
  return value;
}

function httpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

const PROFILE_FIELDS = [
  "mobile",
  "isMobileVerified",
  "currentDesignation",
  "currentCompany",
  "currentCity",
  "currentCountry",
  "totalExperienceYears",
  "totalExperienceMonths",
  "currentSalary",
  "salaryCurrency",
  "noticePeriod",
  "resume",
  "headline",
  "keySkills",
  "employment",
  "education",
  "itSkills",
  "projects",
  "profileSummary",
  "accomplishments",
  "careerProfile",
  "personalDetails",
  "profileVisibility",
  "recruiterVisibility",
];

function calculateProfileCompletion(user) {
  const sections = [
    user.name && user.email,
    user.mobile || user.isMobileVerified,
    user.resume?.fileUrl || user.resume?.storageKey,
    user.headline,
    user.keySkills?.length,
    user.employment?.length,
    user.education?.length,
    user.itSkills?.length,
    user.projects?.length,
    user.profileSummary,
    user.accomplishments &&
      Object.values(user.accomplishments.toObject?.() || user.accomplishments)
        .some((items) => Array.isArray(items) && items.length),
    user.careerProfile?.jobRole,
    user.personalDetails?.dateOfBirth,
  ];
  const completed = sections.filter(Boolean).length;
  return Math.round((completed / sections.length) * 100);
}

export async function getUserById(id) {
  const user = await User.findById(id);
  return user ? safeUser(user) : null;
}

export async function updateUser(id, updates) {
  const user = await User.findById(id);
  if (!user) return null;

  if (updates.name !== undefined) user.name = updates.name;
  let profileChanged = false;
  for (const field of PROFILE_FIELDS) {
    if (updates[field] !== undefined) {
      user[field] = updates[field];
      profileChanged = true;
    }
  }
  if (updates.headline !== undefined) user.headlineUpdatedAt = new Date();
  if (updates.profileSummary !== undefined) user.profileSummaryUpdatedAt = new Date();
  if (updates.email !== undefined) {
    const email = updates.email;
    if (email !== user.email) {
      if (await User.exists({ email })) {
        throw httpError("email already in use", 409);
      }
      const otp = generateOtp();
      user.pendingEmail = email;
      user.pendingEmailOtp = hashOtp(otp);
      user.pendingEmailOtpExpiresAt = new Date(
        Date.now() + env.otpExpiresMinutes * 60 * 1000
      );
      user.pendingEmailOtpSentAt = new Date();
      user.pendingEmailOtpAttempts = 0;
      await sendOtpEmail({
        to: email,
        subject: "Verify your new email",
        otp,
        purpose: "email change",
      });
    }
  }
  if (profileChanged || updates.name !== undefined) {
    user.profileCompletion = calculateProfileCompletion(user);
  }
  await user.save();
  return safeUser(user);
}

export async function verifyEmailChange(id, otp) {
  const user = await User.findById(id).select(
    "+pendingEmail +pendingEmailOtp +pendingEmailOtpExpiresAt +pendingEmailOtpAttempts"
  );
  if (!user || !user.pendingEmail || !user.pendingEmailOtp) {
    throw httpError("no pending email change", 400);
  }
  if (user.pendingEmailOtpExpiresAt.getTime() < Date.now()) {
    user.pendingEmail = undefined;
    user.pendingEmailOtp = undefined;
    user.pendingEmailOtpExpiresAt = undefined;
    await user.save();
    throw httpError("OTP has expired", 400);
  }
  if ((user.pendingEmailOtpAttempts || 0) >= env.otpMaxAttempts) {
    throw httpError("too many invalid OTP attempts", 423);
  }
  if (!verifyOtpHash(otp, user.pendingEmailOtp)) {
    user.pendingEmailOtpAttempts = (user.pendingEmailOtpAttempts || 0) + 1;
    await user.save();
    throw httpError("invalid OTP", 400);
  }
  if (await User.exists({ email: user.pendingEmail })) {
    throw httpError("email already in use", 409);
  }
  user.email = user.pendingEmail;
  user.pendingEmail = undefined;
  user.pendingEmailOtp = undefined;
  user.pendingEmailOtpExpiresAt = undefined;
  user.pendingEmailOtpSentAt = undefined;
  user.pendingEmailOtpAttempts = 0;
  await user.save();
  return safeUser(user);
}

export async function resendEmailChangeOtp(id) {
  const user = await User.findById(id).select("+pendingEmail +pendingEmailOtpSentAt");
  if (!user || !user.pendingEmail) throw httpError("no pending email change", 400);
  if (user.pendingEmailOtpSentAt &&
      Date.now() - user.pendingEmailOtpSentAt.getTime() < env.otpResendSeconds * 1000) {
    throw httpError("please wait before requesting another OTP", 429);
  }
  const otp = generateOtp();
  user.pendingEmailOtp = hashOtp(otp);
  user.pendingEmailOtpExpiresAt = new Date(
    Date.now() + env.otpExpiresMinutes * 60 * 1000
  );
  user.pendingEmailOtpSentAt = new Date();
  user.pendingEmailOtpAttempts = 0;
  await user.save();
  await sendOtpEmail({
    to: user.pendingEmail,
    subject: "Verify your new email",
    otp,
    purpose: "email change",
  });
}

export async function changePassword(id, { currentPassword, password }) {
  const user = await User.findById(id).select("+password +tokenVersion");
  if (!user) throw httpError("user not found", 404);
  if (!(await user.comparePassword(currentPassword))) {
    throw httpError("current password is incorrect", 400);
  }
  user.password = password;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  user.passwordChangedAt = new Date();
  await user.save();
  return safeUser(user);
}
