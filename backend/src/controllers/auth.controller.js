import * as authService from "../services/auth.service.js";

function handleError(err, res, next) {
  if (err.status) {
    return res.status(err.status).json({
      message: err.message,
      errors: [err.message],
    });
  }
  next(err);
}

export async function register(req, res, next) {
  try {
    const user = await authService.registerUser(req.body);
    res.status(201).json({
      message: "registration successful; verify your email with the OTP",
      user,
    });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function verifyEmail(req, res, next) {
  try {
    const user = await authService.verifyEmail(req.body);
    res.status(200).json({ message: "email verified successfully", user });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function resendVerificationOtp(req, res, next) {
  try {
    await authService.resendVerificationOtp(req.body.email);
    res.status(200).json({ message: "verification OTP sent" });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body);
    res.status(200).json({ message: "login successful", ...result });
  } catch (err) {
    handleError(err, res, next);
  }
}

export async function forgotPassword(req, res, next) {
  await authService.forgotPassword(req.body.email);
  res.status(200).json({
    message: "If an account exists for this email, a password reset OTP was sent",
  });
}

export async function resetPassword(req, res, next) {
  try {
    await authService.resetPassword(req.body);
    res.status(200).json({ message: "password reset successfully" });
  } catch (err) {
    handleError(err, res, next);
  }
}
