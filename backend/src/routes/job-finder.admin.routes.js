import { Router } from "express";
import * as adminController from "../jobs/job-finder/job-finder.admin.controller.js";
import { requireAdmin } from "../middlewares/admin.middleware.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(requireAuth, requireAdmin);
router.get("/overview", adminController.getOverview);
router.get("/sessions", adminController.getSessions);
router.get("/sessions/:sessionId", adminController.getSessionDetails);
router.post("/sessions/:sessionId/retry", adminController.retrySession);
router.post("/sessions/:sessionId/cancel", adminController.cancelSession);
router.get("/executions", adminController.getExecutions);
router.get("/errors", adminController.getErrors);
router.get("/usage", adminController.getUsage);
router.get("/audit-logs", adminController.getAuditLogs);
router.post("/queue/pause", adminController.pauseQueue);
router.post("/queue/resume", adminController.resumeQueue);
router.patch("/actors/:actorKey", adminController.updateActor);

export default router;
