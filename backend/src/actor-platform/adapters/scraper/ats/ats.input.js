import { ACTOR_REGISTRY } from "../../../actor-registry.config.js";
import { BaseActorAdapter } from "../../base-actor.adapter.js";
import { profileFilters } from "../shared/profile-filters.js";

function inputError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export class AtsInputAdapter extends BaseActorAdapter {
  buildInput(companies, profileSnapshot = {}) {
    if (!Array.isArray(companies)) {
      throw inputError("ATS input: companies must be an array");
    }

    const companyInputs = companies
      .map((company) => company?.domain || company?.companyName)
      .filter((value) => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean);

    const input = {
      companies: companyInputs,
      maxResultsPerCompany: ACTOR_REGISTRY.ats.maxResultsPerCompany,
      includeDescription: false,
      ...profileFilters(profileSnapshot),
    };
    this.validateInput(input);
    return input;
  }

  validateInput(input) {
    if (!Array.isArray(input?.companies) || input.companies.length === 0) {
      throw inputError("ATS input: companies array is empty");
    }
    if (input.companies.length > ACTOR_REGISTRY.ats.maxCompaniesPerRun) {
      throw inputError(
        `ATS input: exceeds max ${ACTOR_REGISTRY.ats.maxCompaniesPerRun} companies per run`
      );
    }
    if (
      input.companies.some(
        (company) => typeof company !== "string" || !company.trim()
      )
    ) {
      throw inputError("ATS input: each company must be a non-empty string");
    }
    if (
      !Number.isInteger(input.maxResultsPerCompany) ||
      input.maxResultsPerCompany < 1
    ) {
      throw inputError(
        "ATS input: maxResultsPerCompany must be a positive integer"
      );
    }
    if (typeof input.includeDescription !== "boolean") {
      throw inputError("ATS input: includeDescription must be a boolean");
    }
    for (const field of ["titleKeywords", "locationKeywords"]) {
      if (
        input[field] !== undefined &&
        (!Array.isArray(input[field]) ||
          input[field].some((value) => typeof value !== "string"))
      ) {
        throw inputError(`ATS input: ${field} must be an array of strings`);
      }
    }
    if (
      input.remoteOnly !== undefined &&
      typeof input.remoteOnly !== "boolean"
    ) {
      throw inputError("ATS input: remoteOnly must be a boolean");
    }
    if (
      input.maxItems !== undefined &&
      (!Number.isInteger(input.maxItems) || input.maxItems < 1)
    ) {
      throw inputError("ATS input: maxItems must be a positive integer");
    }
    return true;
  }
}

export default AtsInputAdapter;
