import { Router } from "express";
import healthRoutes from "./health.routes.js";
import userRoutes from "./user.routes.js";
import authRoutes from "./auth.routes.js";
import resumeRoutes from "./resume.routes.js";
import companyRoutes from "./company.routes.js";
import jobFinderRoutes from "./job-finder.routes.js";
import jobFinderAdminRoutes from "./job-finder.admin.routes.js";

const router = Router();

router.use(healthRoutes);
router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/resume", resumeRoutes);
router.use("/companies", companyRoutes);
router.use("/api/job-finder", jobFinderRoutes);
router.use("/api/admin/job-finder", jobFinderAdminRoutes);

export default router;
