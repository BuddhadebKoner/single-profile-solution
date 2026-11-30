import { ACTOR_REGISTRY } from "../../../actor-registry.config.js";
import { BaseActorAdapter } from "../../base-actor.adapter.js";
import { profileFilters } from "../shared/profile-filters.js";

function inputError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

export class WorkdayInputAdapter extends BaseActorAdapter {
  buildInput(companies, profileSnapshot = {}) {
    if (!Array.isArray(companies)) {
      throw inputError("Workday input: companies must be an array");
    }

    const boards = companies
      .filter((company) => company?.atsPlatform === "workday")
      .map((company) => company?.boardUrl)
      .filter((value) => typeof value === "string")
      .map((value) => value.trim())
      .filter(Boolean);

    if (boards.length !== companies.length) {
      throw inputError(
        "Workday input: every selected company must have a Workday board URL"
      );
    }

    const input = {
      boards,
      maxResultsPerCompany: ACTOR_REGISTRY.workday.maxResultsPerCompany,
      includeDescription: false,
      ...profileFilters(profileSnapshot),
    };
    this.validateInput(input);
    return input;
  }

  validateInput(input) {
    if (!Array.isArray(input?.boards) || input.boards.length === 0) {
      throw inputError("Workday input: boards array is empty");
    }
    if (input.boards.length > ACTOR_REGISTRY.workday.maxBoardsPerRun) {
      throw inputError(
        `Workday input: exceeds max ${ACTOR_REGISTRY.workday.maxBoardsPerRun} boards per run`
      );
    }
    if (
      input.boards.some((board) => {
        if (typeof board !== "string") return true;
        try {
          return !["http:", "https:"].includes(new URL(board).protocol);
        } catch {
          return true;
        }
      })
    ) {
      throw inputError(
        "Workday input: each board must be a valid HTTP or HTTPS URL"
      );
    }
    if (
      !Number.isInteger(input.maxResultsPerCompany) ||
      input.maxResultsPerCompany < 1
    ) {
      throw inputError(
        "Workday input: maxResultsPerCompany must be a positive integer"
      );
    }
    if (typeof input.includeDescription !== "boolean") {
      throw inputError("Workday input: includeDescription must be a boolean");
    }
    for (const field of ["titleKeywords", "locationKeywords"]) {
      if (
        input[field] !== undefined &&
        (!Array.isArray(input[field]) ||
          input[field].some((value) => typeof value !== "string"))
      ) {
        throw inputError(`Workday input: ${field} must be an array of strings`);
      }
    }
    if (
      input.remoteOnly !== undefined &&
      typeof input.remoteOnly !== "boolean"
    ) {
      throw inputError("Workday input: remoteOnly must be a boolean");
    }
    return true;
  }
}

export default WorkdayInputAdapter;
