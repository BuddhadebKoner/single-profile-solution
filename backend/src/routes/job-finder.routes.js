import { Router } from "express";
import rateLimit from "express-rate-limit";
import * as jobFinderController from "../jobs/job-finder/job-finder.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();
const searchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "too many job search requests",
    errors: ["too many job search requests"],
  },
});

router.use(requireAuth);
router.post("/search", searchLimiter, jobFinderController.createSearch);
router.get("/sessions", jobFinderController.getHistory);
router.get("/sessions/current", jobFinderController.getCurrentSession);
router.get("/sessions/:sessionId/events", jobFinderController.streamProgress);
router.get("/sessions/:sessionId/progress", jobFinderController.getProgress);
router.post("/sessions/:sessionId/cancel", jobFinderController.cancelSession);
router.get("/sessions/:sessionId", jobFinderController.getSession);
router.get("/sessions/:sessionId/jobs", jobFinderController.getResults);

export default router;
