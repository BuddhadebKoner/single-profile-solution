import { Router } from "express";
import * as userController from "../controllers/user.controller.js";
import {
  validateUpdateUser,
  validateChangePassword,
  validateOtp,
} from "../validators/user.validator.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/me", requireAuth, userController.getMe);
router.put("/me", requireAuth, validateUpdateUser, userController.updateMe);
router.post("/me/email/verify", requireAuth, validateOtp, userController.verifyEmailChange);
router.post("/me/email/resend", requireAuth, userController.resendEmailChange);
router.put("/me/password", requireAuth, validateChangePassword, userController.changePassword);

export default router;
