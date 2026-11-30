import * as companyService from "./company.service.js";
import * as actorRunService from "./actor-run.service.js";
import { env } from "../../config/env.config.js";

export function getAdminAccess(req, res) {
  const isAdmin = env.adminEmails.includes(req.userEmail?.toLowerCase());
  return res.status(200).json({ isAdmin });
}

function handleError(error, res, next) {
  if (error.status) {
    return res.status(error.status).json({
      message: error.message,
      errors: [error.message],
    });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({
      message: "validation failed",
      errors: Object.values(error.errors || {}).map((item) => item.message),
    });
  }
  if (error.code === 11000) {
    return res.status(409).json({
      message: "company domain already exists",
      errors: ["company domain already exists"],
    });
  }
  next(error);
}

export async function getCompanies(_req, res, next) {
  try {
    const companies = await companyService.getCompanies();
    return res.status(200).json({ companies });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getAvailableCompanies(_req, res, next) {
  try {
    const companies = await companyService.getAvailableCompanies();
    return res.status(200).json({ companies });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function createCompany(req, res, next) {
  try {
    const company = await companyService.addCompany(req.body);
    return res.status(201).json({ company });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function updateCompany(req, res, next) {
  try {
    const company =
      Object.keys(req.body).length === 1 && req.body.enabled !== undefined
        ? await companyService.toggleEnabled(req.params.id, req.body.enabled)
        : await companyService.updateCompany(req.params.id, req.body);
    if (!company) {
      return res
        .status(404)
        .json({ message: "company not found", errors: ["company not found"] });
    }
    return res.status(200).json({ company });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function removeCompany(req, res, next) {
  try {
    const company = await companyService.deleteCompany(req.params.id);
    if (!company) {
      return res
        .status(404)
        .json({ message: "company not found", errors: ["company not found"] });
    }
    return res.status(200).json({ message: "company deleted" });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function detectAts(req, res, next) {
  try {
    const company = await companyService.detectAndAddCompany(req.body);
    return res.status(200).json({ message: "ATS detected", company });
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function runAtsActor(req, res, next) {
  if (
    req.body === null ||
    typeof req.body !== "object" ||
    Array.isArray(req.body)
  ) {
    return res.status(400).json({
      message: "validation failed",
      errors: ["request body must be an object"],
    });
  }
  try {
    const result = await actorRunService.runAtsActor(req.body, req.userId);
    return res.status(201).json(result);
  } catch (error) {
    return handleError(error, res, next);
  }
}

export async function getActorRuns(_req, res, next) {
  try {
    const runs = await actorRunService.getRecentActorRuns();
    return res.status(200).json({ runs });
  } catch (error) {
    return handleError(error, res, next);
  }
}
