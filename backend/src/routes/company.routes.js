import { Router } from "express";
import rateLimit from "express-rate-limit";
import * as companyController from "../jobs/companies/company.controller.js";
import {
  validateCreateCompany,
  validateDetectAts,
  validateUpdateCompany,
} from "../jobs/companies/company.validator.js";
import { requireAdmin } from "../middlewares/admin.middleware.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();
const atsFinderLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "too many ATS detection requests",
    errors: ["too many ATS detection requests"],
  },
});
const actorRunLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    message: "too many actor run requests",
    errors: ["too many actor run requests"],
  },
});

router.get("/access", requireAuth, companyController.getAdminAccess);
router.get("/available", requireAuth, companyController.getAvailableCompanies);
router.use(requireAuth, requireAdmin);
router.get("/actor-inputs", companyController.getActorRuns);
router.post(
  "/actor-inputs/run",
  actorRunLimiter,
  companyController.runAtsActor
);
router.get("/", companyController.getCompanies);
router.post("/", validateCreateCompany, companyController.createCompany);
router.post(
  "/detect-ats",
  atsFinderLimiter,
  validateDetectAts,
  companyController.detectAts
);
router.patch("/:id", validateUpdateCompany, companyController.updateCompany);
router.delete("/:id", companyController.removeCompany);

export default router;
