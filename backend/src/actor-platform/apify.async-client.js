import { env } from "../config/env.config.js";

const REQUEST_TIMEOUT_MS = 30_000;

function httpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function actorPath(actorId) {
  return encodeURIComponent(actorId.replace("/", "~"));
}

async function apifyRequest(url, options = {}) {
  if (!env.apifyApiToken) {
    throw httpError("Apify is not configured; set APIFY_API_TOKEN", 503);
  }
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: {
        Authorization: `Bearer ${env.apifyApiToken}`,
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      throw httpError("Apify API request timed out", 504);
    }
    throw httpError("Unable to reach Apify", 502);
  }

  if (!response.ok) {
    const status = response.status === 429 ? 503 : 502;
    const error = httpError(
      `Apify API request failed with status ${response.status}`,
      status
    );
    error.retryAfter = response.headers.get("retry-after");
    throw error;
  }
  try {
    return await response.json();
  } catch {
    throw httpError("Apify returned an invalid response", 502);
  }
}

export async function startActor(actorId, input) {
  const url = new URL(
    `${env.apifyBaseUrl}/acts/${actorPath(actorId)}/runs`
  );
  url.searchParams.set("timeout", String(env.apifyTimeoutSeconds));

  const response = await apifyRequest(url, {
    method: "POST",
    body: JSON.stringify(input),
  });
  const run = response?.data;
  if (
    typeof run?.id !== "string" ||
    typeof run?.defaultDatasetId !== "string"
  ) {
    throw httpError("Apify did not return a run ID and dataset ID", 502);
  }
  return {
    runId: run.id,
    datasetId: run.defaultDatasetId,
    status: run.status,
  };
}

export async function getActorRun(runId) {
  const response = await apifyRequest(
    `${env.apifyBaseUrl}/actor-runs/${encodeURIComponent(runId)}`
  );
  if (!response?.data || typeof response.data.status !== "string") {
    throw httpError("Apify returned invalid actor run status", 502);
  }
  return response.data;
}

export async function abortActorRun(runId) {
  const url = new URL(
    `${env.apifyBaseUrl}/actor-runs/${encodeURIComponent(runId)}/abort`
  );
  const response = await apifyRequest(url, { method: "POST" });
  if (!response?.data || typeof response.data.status !== "string") {
    throw httpError("Apify returned invalid actor abort response", 502);
  }
  return response.data;
}

export async function getDatasetItemsPage(datasetId, offset, limit) {
  const url = new URL(
    `${env.apifyBaseUrl}/datasets/${encodeURIComponent(datasetId)}/items`
  );
  url.searchParams.set("format", "json");
  url.searchParams.set("offset", String(offset));
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("clean", "0");

  const items = await apifyRequest(url);
  if (!Array.isArray(items)) {
    throw httpError("Apify dataset page was not an array", 502);
  }
  return items;
}
