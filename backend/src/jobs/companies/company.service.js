import { isValidObjectId } from "mongoose";
import {
  ATS_PLATFORMS,
  COMPANY_CATEGORIES,
} from "../../constants/company.constants.js";
import { ACTOR_REGISTRY } from "../../actor-platform/actor-registry.config.js";
import { runActor } from "../../actor-platform/apify.client.js";
import { buildAtsFinderInput } from "../../actor-platform/adapters/utility/ats-finder/ats-finder.input.js";
import { normalizeAtsFinderOutput } from "../../actor-platform/adapters/utility/ats-finder/ats-finder.output.js";
import { Company } from "./company.model.js";

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function normalizeCompanyDomain(domain) {
  if (typeof domain !== "string") {
    throw httpError("domain is required", 400);
  }

  const normalized = domain
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "");
  const hostname = normalized.split("/")[0].split(":")[0];
  if (
    hostname !== normalized ||
    hostname.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(hostname)
  ) {
    throw httpError(
      "domain must be a valid hostname without a path or port",
      400
    );
  }
  return hostname;
}

function normalizeCategories(categories = []) {
  if (!Array.isArray(categories)) {
    throw httpError("categories must be an array", 400);
  }
  const invalid = categories.filter(
    (category) => !COMPANY_CATEGORIES.includes(category)
  );
  if (invalid.length) {
    throw httpError(
      `unsupported company categories: ${invalid.join(", ")}`,
      400
    );
  }
  return [...new Set(categories)];
}

function companyNameFromDomain(domain) {
  return domain
    .split(".")[0]
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function validateId(id) {
  if (!isValidObjectId(id)) throw httpError("invalid company id", 400);
}

export async function getCompanies() {
  return Company.find().sort({ companyName: 1 });
}

export async function getAvailableCompanies() {
  return Company.find({ enabled: true })
    .select("_id companyName domain")
    .sort({ companyName: 1 })
    .lean();
}

export async function getCompaniesByCategory(categories) {
  const normalized = normalizeCategories(
    typeof categories === "string" ? [categories] : categories
  );
  if (!normalized.length) return [];
  return Company.find({ enabled: true, categories: { $in: normalized } }).sort({
    companyName: 1,
  });
}

export async function getCompaniesByDomains(domains) {
  if (!Array.isArray(domains) || domains.length === 0) return [];
  const normalized = [
    ...new Set(domains.map((domain) => normalizeCompanyDomain(domain))),
  ];
  return Company.find({ enabled: true, domain: { $in: normalized } }).sort({
    companyName: 1,
  });
}

export async function addCompany(companyData) {
  const company = {
    companyName: companyData.companyName,
    domain: normalizeCompanyDomain(companyData.domain),
    atsPlatform: companyData.atsPlatform,
    boardUrl: companyData.boardUrl,
    categories: normalizeCategories(companyData.categories),
    ...(companyData.enabled === undefined
      ? {}
      : { enabled: companyData.enabled }),
  };
  return Company.create(company);
}

export async function updateCompany(id, updates) {
  validateId(id);
  const safeUpdates = { ...updates };
  if (safeUpdates.domain !== undefined) {
    safeUpdates.domain = normalizeCompanyDomain(safeUpdates.domain);
  }
  if (safeUpdates.categories !== undefined) {
    safeUpdates.categories = normalizeCategories(safeUpdates.categories);
  }
  return Company.findByIdAndUpdate(
    id,
    { $set: safeUpdates },
    {
      new: true,
      runValidators: true,
    }
  );
}

export async function toggleEnabled(id, enabled) {
  validateId(id);
  if (typeof enabled !== "boolean") {
    throw httpError("enabled must be a boolean", 400);
  }
  return Company.findByIdAndUpdate(
    id,
    { $set: { enabled } },
    {
      new: true,
      runValidators: true,
    }
  );
}

export async function deleteCompany(id) {
  validateId(id);
  return Company.findByIdAndDelete(id);
}

export async function detectAndAddCompany({
  domain,
  companyName,
  categories = [],
}) {
  const normalizedDomain = normalizeCompanyDomain(domain);
  const actor = ACTOR_REGISTRY.atsFinder;
  if (!actor.enabled) throw httpError("ATS finder actor is disabled", 503);

  const rawResults = await runActor(
    actor.actorId,
    buildAtsFinderInput(normalizedDomain)
  );
  const detected = normalizeAtsFinderOutput(rawResults);
  if (!ATS_PLATFORMS.includes(detected.atsPlatform)) {
    throw httpError(
      `ATS finder returned unsupported platform: ${detected.atsPlatform}`,
      422
    );
  }

  return Company.findOneAndUpdate(
    { domain: normalizedDomain },
    {
      $set: {
        atsPlatform: detected.atsPlatform,
        boardUrl: detected.boardUrl,
        lastTestedAt: new Date(),
      },
      $setOnInsert: {
        companyName:
          typeof companyName === "string" && companyName.trim()
            ? companyName.trim()
            : companyNameFromDomain(normalizedDomain),
        categories: normalizeCategories(categories),
        enabled: true,
        lastSuccessfulRunAt: null,
      },
    },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  );
}
