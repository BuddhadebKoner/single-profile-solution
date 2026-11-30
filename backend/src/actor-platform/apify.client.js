import { env } from "../config/env.config.js";

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export async function runActor(actorId, input) {
  if (!env.apifyApiToken) {
    throw httpError("Apify is not configured; set APIFY_API_TOKEN", 503);
  }

  const url = new URL(
    `${env.apifyBaseUrl}/acts/${encodeURIComponent(actorId)}/run-sync-get-dataset-items`
  );
  url.searchParams.set("timeout", String(env.apifySyncTimeoutSeconds));

  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.apifyApiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout((env.apifySyncTimeoutSeconds + 10) * 1000),
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw httpError("Apify actor request timed out", 504);
    }
    throw httpError("Unable to reach Apify", 502);
  }

  if (!response.ok) {
    throw httpError(
      `Apify actor request failed with status ${response.status}`,
      502
    );
  }
  try {
    return await response.json();
  } catch {
    throw httpError("Apify actor returned an invalid response", 502);
  }
}
