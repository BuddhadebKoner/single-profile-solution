import { Router } from "express";
import rateLimit from "express-rate-limit";
import * as authController from "../controllers/auth.controller.js";
import {
  validateRegister,
  validateLogin,
  validateEmail,
  validateOtp,
  validateResetPassword,
} from "../validators/auth.validator.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "too many login attempts", errors: ["too many login attempts"] },
});
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "too many OTP requests", errors: ["too many OTP requests"] },
});

router.post("/register", otpLimiter, validateRegister, authController.register);
router.post("/verify-email", otpLimiter, validateOtp, authController.verifyEmail);
router.post("/resend-verification", otpLimiter, validateEmail, authController.resendVerificationOtp);
router.post("/login", loginLimiter, validateLogin, authController.login);
router.post("/forgot-password", otpLimiter, validateEmail, authController.forgotPassword);
router.post("/reset-password", otpLimiter, validateResetPassword, authController.resetPassword);

export default router;
