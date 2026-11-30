import {
  ATS_PLATFORMS,
  COMPANY_CATEGORIES,
} from "../../constants/company.constants.js";

const DOMAIN_RE = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const COMPANY_FIELDS = new Set([
  "companyName",
  "domain",
  "atsPlatform",
  "boardUrl",
  "categories",
  "enabled",
]);

function hasObjectBody(req) {
  return (
    req.body !== null &&
    typeof req.body === "object" &&
    !Array.isArray(req.body)
  );
}

function validateCategories(categories, errors) {
  if (!Array.isArray(categories)) {
    errors.push("categories must be an array");
    return;
  }
  if (categories.some((category) => !COMPANY_CATEGORIES.includes(category))) {
    errors.push("categories contains an unsupported company category");
  }
}

function validateDomain(domain, errors) {
  if (
    typeof domain !== "string" ||
    !DOMAIN_RE.test(domain.trim().toLowerCase())
  ) {
    errors.push("domain must be a valid hostname");
  }
}

function validateBoardUrl(boardUrl, errors) {
  if (typeof boardUrl !== "string") {
    errors.push("boardUrl must be a valid HTTP or HTTPS URL");
    return;
  }
  try {
    const url = new URL(boardUrl);
    if (!["http:", "https:"].includes(url.protocol)) {
      errors.push("boardUrl must be a valid HTTP or HTTPS URL");
    }
  } catch {
    errors.push("boardUrl must be a valid HTTP or HTTPS URL");
  }
}

export function validateCreateCompany(req, res, next) {
  if (!hasObjectBody(req)) {
    return res.status(400).json({
      message: "validation failed",
      errors: ["request body must be an object"],
    });
  }
  const { companyName, domain, atsPlatform, boardUrl, categories, enabled } =
    req.body;
  const errors = [];
  if (Object.keys(req.body).some((field) => !COMPANY_FIELDS.has(field))) {
    errors.push("request contains an unsupported company field");
  }
  if (typeof companyName !== "string" || !companyName.trim()) {
    errors.push("companyName is required");
  }
  validateDomain(domain, errors);
  if (!ATS_PLATFORMS.includes(atsPlatform)) {
    errors.push("atsPlatform is unsupported");
  }
  validateBoardUrl(boardUrl, errors);
  if (categories !== undefined) validateCategories(categories, errors);
  if (enabled !== undefined && typeof enabled !== "boolean") {
    errors.push("enabled must be a boolean");
  }
  if (errors.length)
    return res.status(400).json({ message: "validation failed", errors });
  next();
}

export function validateUpdateCompany(req, res, next) {
  if (!hasObjectBody(req)) {
    return res.status(400).json({
      message: "validation failed",
      errors: ["request body must be an object"],
    });
  }
  const updates = req.body;
  const errors = [];
  const fields = Object.keys(updates);
  if (!fields.length) errors.push("at least one company field is required");
  if (fields.some((field) => !COMPANY_FIELDS.has(field))) {
    errors.push("request contains an unsupported company field");
  }
  if (
    updates.companyName !== undefined &&
    (typeof updates.companyName !== "string" || !updates.companyName.trim())
  ) {
    errors.push("companyName must be a non-empty string");
  }
  if (updates.domain !== undefined) validateDomain(updates.domain, errors);
  if (
    updates.atsPlatform !== undefined &&
    !ATS_PLATFORMS.includes(updates.atsPlatform)
  ) {
    errors.push("atsPlatform is unsupported");
  }
  if (updates.boardUrl !== undefined)
    validateBoardUrl(updates.boardUrl, errors);
  if (updates.categories !== undefined)
    validateCategories(updates.categories, errors);
  if (updates.enabled !== undefined && typeof updates.enabled !== "boolean") {
    errors.push("enabled must be a boolean");
  }
  if (errors.length)
    return res.status(400).json({ message: "validation failed", errors });
  next();
}

export function validateDetectAts(req, res, next) {
  if (!hasObjectBody(req)) {
    return res.status(400).json({
      message: "validation failed",
      errors: ["request body must be an object"],
    });
  }
  const { domain, companyName, categories } = req.body;
  const errors = [];
  validateDomain(domain, errors);
  if (
    companyName !== undefined &&
    (typeof companyName !== "string" || !companyName.trim())
  ) {
    errors.push("companyName must be a non-empty string");
  }
  if (categories !== undefined) validateCategories(categories, errors);
  if (errors.length)
    return res.status(400).json({ message: "validation failed", errors });
  next();
}
