import { ATS_PLATFORMS } from "../../../../constants/company.constants.js";

function invalidOutput(message) {
  const error = new Error(message);
  error.status = 502;
  return error;
}

function unwrapResult(rawResults) {
  let result = Array.isArray(rawResults) ? rawResults[0] : rawResults;
  for (let depth = 0; depth < 3; depth += 1) {
    if (!result || typeof result !== "object") return result;
    if (result.results === undefined) return result;

    const nested = result.results;
    if (typeof nested === "string") {
      try {
        result = JSON.parse(nested);
      } catch {
        return null;
      }
    } else {
      result = nested;
    }
    if (Array.isArray(result)) result = result[0];
  }
  return result;
}

export function normalizeAtsFinderOutput(rawResults) {
  const result = unwrapResult(rawResults);
  if (!result || typeof result !== "object") {
    throw invalidOutput(
      "ATS finder returned no structured company result; check the actor dataset output"
    );
  }

  if (result.atsFound === false) {
    throw invalidOutput(
      "ATS finder found no supported public ATS board for this domain"
    );
  }

  const atsPlatform =
    typeof (result.atsPlatform ?? result.platform) === "string"
      ? (result.atsPlatform ?? result.platform).trim().toLowerCase()
      : "";
  if (!ATS_PLATFORMS.includes(atsPlatform)) {
    throw invalidOutput(
      `ATS finder returned unsupported or missing ATS platform${atsPlatform ? `: ${atsPlatform}` : ""}`
    );
  }

  let boardUrl;
  try {
    boardUrl = new URL(result.boardUrl);
  } catch {
    throw invalidOutput("ATS finder returned an invalid board URL");
  }
  if (!["http:", "https:"].includes(boardUrl.protocol)) {
    throw invalidOutput("ATS finder returned an invalid board URL");
  }

  return { atsPlatform, boardUrl: boardUrl.toString() };
}
