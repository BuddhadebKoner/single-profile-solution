import { createHash } from "node:crypto";
import { ACTOR_REGISTRY } from "../../../actor-registry.config.js";
import { BaseActorAdapter } from "../../base-actor.adapter.js";

function outputError(message) {
  const error = new Error(message);
  error.status = 502;
  return error;
}

function firstString(...values) {
  return values.find(
    (value) => typeof value === "string" && value.trim().length > 0
  )?.trim();
}

function firstIdentifier(...values) {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) {
      return String(value);
    }
  }
  return null;
}

function toDateOrNull(value) {
  if (value === undefined || value === null || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export class AtsOutputAdapter extends BaseActorAdapter {
  normalizeOutput(raw) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw outputError("ATS output must be a record object");
    }

    const applyUrl = firstString(raw.applyUrl, raw.jobUrl, raw.url);
    if (!applyUrl) return null;

    const company = firstString(raw.company, raw.companyName) || "Unknown";
    const title = firstString(raw.title, raw.jobTitle) || "";
    const location = firstString(raw.location, raw.jobLocation) || "";
    const externalId =
      firstIdentifier(raw.jobId, raw.id) ||
      createHash("sha256")
        .update(JSON.stringify({ company, title, location, applyUrl }))
        .digest("hex");
    const atsPlatform =
      firstString(raw.ats, raw.atsPlatform)?.toLowerCase() || "unknown";

    return {
      externalId,
      company,
      title,
      description:
        firstString(raw.description, raw.jobDescription) || null,
      location,
      isRemote:
        raw.remote === true ||
        raw.isRemote === true ||
        /remote/i.test(location),
      applyUrl,
      employmentType: firstString(raw.employmentType) || null,
      postedAt: toDateOrNull(raw.postedAt),
      sourceActor: ACTOR_REGISTRY.ats.actorId,
      atsPlatform,
      collectedAt: new Date(),
    };
  }
}

export default AtsOutputAdapter;