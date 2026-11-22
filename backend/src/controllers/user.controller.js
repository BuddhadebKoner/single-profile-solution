import * as userService from "../services/user.service.js";

function handleError(err, res, next) {
  if (err.status) {
    return res.status(err.status).json({
      message: err.message,
      errors: [err.message],
    });
  }
  if (err.name === "ValidationError") {
    return res.status(400).json({
      message: "validation failed",
      errors: Object.values(err.errors || {}).map((error) => error.message),
    });
  }
  next(err);
}

export async function getMe(req, res, next) {
  try {
    const user = await userService.getUserById(req.userId);
    if (!user) return res.status(404).json({ message: "user not found", errors: ["user not found"] });
    res.status(200).json({ user });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function updateMe(req, res, next) {
  try {
    const user = await userService.updateUser(req.userId, req.body);
    if (!user) return res.status(404).json({ message: "user not found", errors: ["user not found"] });
    const emailPending = Boolean(req.body.email);
    res.status(200).json({
      message: emailPending
        ? "profile updated; verify the pending email address"
        : "profile updated",
      user,
    });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function verifyEmailChange(req, res, next) {
  try {
    const user = await userService.verifyEmailChange(req.userId, req.body.otp);
    res.status(200).json({ message: "email changed successfully", user });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function resendEmailChange(req, res, next) {
  try {
    await userService.resendEmailChangeOtp(req.userId);
    res.status(200).json({ message: "email change OTP sent" });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function changePassword(req, res, next) {
  try {
    const user = await userService.changePassword(req.userId, req.body);
    res.status(200).json({
      message: "password changed successfully; existing sessions were invalidated",
      user,
    });
  } catch (err) {
    handleError(err, res, next);
  }
}
