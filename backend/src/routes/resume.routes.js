import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { generateResume } from "../controllers/resume.controller.js";

const router = Router();

router.post("/generate", requireAuth, generateResume);

export default router;
